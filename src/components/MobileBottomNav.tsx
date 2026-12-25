import React from 'react';
import { SidebarSection } from './LeftSidebar';

export type MobileNavKey = 'trade' | 'help' | 'account' | 'tournaments' | 'more';

interface MobileBottomNavProps {
  activeSection: SidebarSection;
  helpOpen?: boolean;
  onSelect: (key: MobileNavKey) => void;
  tournamentsBadgeCount?: number;
  moreBadgeCount?: number;
  className?: string;
}

const MASK_BASE =
  'block bg-current shrink-0 transition-transform duration-150 [mask-size:contain] [mask-repeat:no-repeat] [mask-position:center] [-webkit-mask-size:contain] [-webkit-mask-repeat:no-repeat] [-webkit-mask-position:center]';

const NAV_ICON_MASK: Record<MobileNavKey, string> = {
  trade:
    "[mask-image:url('/assets/icons/nav/nav_trade.png')] [-webkit-mask-image:url('/assets/icons/nav/nav_trade.png')]",
  help:
    "[mask-image:url('/assets/icons/nav/nav_help.png')] [-webkit-mask-image:url('/assets/icons/nav/nav_help.png')]",
  account:
    "[mask-image:url('/assets/icons/nav/nav_account.png')] [-webkit-mask-image:url('/assets/icons/nav/nav_account.png')]",
  tournaments:
    "[mask-image:url('/assets/icons/nav/nav_tournaments.png')] [-webkit-mask-image:url('/assets/icons/nav/nav_tournaments.png')]",
  more:
    "[mask-image:url('/assets/icons/nav/nav_more.png')] [-webkit-mask-image:url('/assets/icons/nav/nav_more.png')]",
};

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  helpOpen = false,
  onSelect,
  tournamentsBadgeCount = 5,
  moreBadgeCount = 5,
  className = '',
}) => {
  const activeKey: MobileNavKey = helpOpen
    ? 'help'
    : activeSection === 'support' || activeSection === 'help'
    ? 'help'
    : activeSection === 'account'
    ? 'account'
    : activeSection === 'tournaments'
    ? 'tournaments'
    : activeSection === 'more' || activeSection === 'analytics' || activeSection === 'market'
    ? 'more'
    : 'trade';

  const colorClass = (key: MobileNavKey) =>
    activeKey === key ? 'text-white' : 'text-[#61636C] hover:text-[#9AA0B2]';

  const btnClass = (key: MobileNavKey) =>
    `mob-bottom-nav-btn mob-press-strong relative h-[48px] min-[340px]:h-[50px] flex items-center justify-center transition-colors cursor-pointer ${colorClass(
      key
    )}`;

  const badgeClass =
    'absolute -top-[7px] -right-[9px] min-[360px]:-top-[8px] min-[360px]:-right-[10px] min-w-[15px] h-[15px] min-[360px]:min-w-[17px] min-[360px]:h-[17px] px-0.5 min-[360px]:px-1 rounded-full bg-[#1E96FF] text-white text-[9.5px] min-[360px]:text-[10.5px] font-bold flex items-center justify-center leading-none tabular-nums shadow-[0_1px_4px_rgba(30,150,255,0.45)]';

  return (
    <nav
      aria-label="Mobile navigation"
      className={`grid md:hidden grid-cols-5 items-center w-full max-w-full overflow-hidden bg-[#1C1F2D] border-t border-[#2A3044] shrink-0 select-none ${className}`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* 1. Trade — Exact reference chart icon */}
      <button
        type="button"
        onClick={() => onSelect('trade')}
        aria-label="Trade"
        aria-current={activeKey === 'trade' ? 'page' : undefined}
        className={btnClass('trade')}
      >
        <span
          aria-hidden="true"
          className={`${MASK_BASE} ${NAV_ICON_MASK.trade} w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px]`}
        />
      </button>

      {/* 2. Help — Exact reference ? bubble icon */}
      <button
        type="button"
        onClick={() => onSelect('help')}
        aria-label="Help"
        aria-current={activeKey === 'help' ? 'page' : undefined}
        className={btnClass('help')}
      >
        <span
          aria-hidden="true"
          className={`${MASK_BASE} ${NAV_ICON_MASK.help} w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px]`}
        />
      </button>

      {/* 3. Account — Exact reference user silhouette icon */}
      <button
        type="button"
        onClick={() => onSelect('account')}
        aria-label="Account"
        aria-current={activeKey === 'account' ? 'page' : undefined}
        className={btnClass('account')}
      >
        <span
          aria-hidden="true"
          className={`${MASK_BASE} ${NAV_ICON_MASK.account} w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px]`}
        />
      </button>

      {/* 4. Tournaments — Exact reference trophy icon + blue badge */}
      <button
        type="button"
        onClick={() => onSelect('tournaments')}
        aria-label="Tournaments"
        aria-current={activeKey === 'tournaments' ? 'page' : undefined}
        className={btnClass('tournaments')}
      >
        <span className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className={`${MASK_BASE} ${NAV_ICON_MASK.tournaments} w-[21px] h-[21px] min-[340px]:w-[23px] min-[340px]:h-[23px]`}
          />
          {tournamentsBadgeCount > 0 && (
            <span className={badgeClass}>{tournamentsBadgeCount}</span>
          )}
        </span>
      </button>

      {/* 5. More — Exact reference rounded-square ellipsis icon + blue badge */}
      <button
        type="button"
        onClick={() => onSelect('more')}
        aria-label="More"
        aria-current={activeKey === 'more' ? 'page' : undefined}
        className={btnClass('more')}
      >
        <span className="relative flex items-center justify-center">
          <span
            aria-hidden="true"
            className={`${MASK_BASE} ${NAV_ICON_MASK.more} w-[21px] h-[21px] min-[340px]:w-[23px] min-[340px]:h-[23px]`}
          />
          {moreBadgeCount > 0 && (
            <span className={badgeClass}>{moreBadgeCount}</span>
          )}
        </span>
      </button>
    </nav>
  );
};
