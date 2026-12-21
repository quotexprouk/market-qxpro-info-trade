import React from 'react';
import { SidebarSection } from './LeftSidebar';

export type MobileNavKey = 'trade' | 'help' | 'account' | 'tournaments' | 'more';

interface MobileBottomNavProps {
  activeSection: SidebarSection;
  helpOpen?: boolean;
  onSelect: (key: MobileNavKey) => void;
  className?: string;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeSection,
  helpOpen = false,
  onSelect,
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
    activeKey === key ? 'text-white' : 'text-[#6D758D] hover:text-[#B4BCD2]';

  return (
    <nav
      aria-label="Mobile navigation"
      className={`grid md:hidden grid-cols-5 items-center w-full max-w-full overflow-hidden bg-[#1C1F2D] border-t border-[#2A3044] shrink-0 select-none ${className}`}
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      {/* 1. Trade (Chart / Picture frame icon matching IMG_0290/0291/0292) */}
      <button
        type="button"
        onClick={() => onSelect('trade')}
        aria-label="Trade"
        className={`h-[48px] min-[340px]:h-[50px] flex items-center justify-center transition-colors cursor-pointer ${colorClass('trade')}`}
      >
        <svg viewBox="0 0 24 24" className="w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px]" fill="currentColor" aria-hidden="true">
          <path d="M4.5 4h15A2.5 2.5 0 0 1 22 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5v-11A2.5 2.5 0 0 1 4.5 4Zm0 2a.5.5 0 0 0-.5.5v8.2l3.8-3.8a1.2 1.2 0 0 1 1.7 0l3.2 3.2 2.4-2.4a1.2 1.2 0 0 1 1.7 0L20 14.9V6.5a.5.5 0 0 0-.5-.5h-15Z" />
        </svg>
      </button>

      {/* 2. Help (? chat bubble icon matching IMG_0290/0291/0292) */}
      <button
        type="button"
        onClick={() => onSelect('help')}
        aria-label="Help"
        className={`h-[48px] min-[340px]:h-[50px] flex items-center justify-center transition-colors cursor-pointer ${colorClass('help')}`}
      >
        <svg viewBox="0 0 24 24" className="w-[19px] h-[19px] min-[340px]:w-[21px] min-[340px]:h-[21px]" fill="currentColor" aria-hidden="true">
          <path d="M12 2.5C6.75 2.5 2.5 6.45 2.5 11.33c0 2.02.72 3.9 1.98 5.42L3.5 20.6a.65.65 0 0 0 .82.78l3.9-1.22c1.18.42 2.46.65 3.78.65 5.25 0 9.5-3.95 9.5-8.83 0-4.88-4.25-9.48-9.5-9.48Zm.05 14.15a1.15 1.15 0 1 1 0-2.3 1.15 1.15 0 0 1 0 2.3Zm1.52-4.82c-.47.34-.65.58-.65 1.16v.26h-1.85v-.42c0-1.02.38-1.63 1.14-2.16.65-.45.98-.75.98-1.25 0-.6-.48-.98-1.15-.98-.72 0-1.18.42-1.28 1.12H8.85c.14-1.74 1.38-2.82 3.22-2.82 1.84 0 3.08 1.02 3.08 2.52 0 1.08-.54 1.8-1.58 2.57Z" />
        </svg>
      </button>

      {/* 3. Account (User silhouette matching IMG_0290/0291/0292) */}
      <button
        type="button"
        onClick={() => onSelect('account')}
        aria-label="Account"
        className={`h-[48px] min-[340px]:h-[50px] flex items-center justify-center transition-colors cursor-pointer ${colorClass('account')}`}
      >
        <svg viewBox="0 0 24 24" className="w-[19px] h-[19px] min-[340px]:w-[21px] min-[340px]:h-[21px]" fill="currentColor" aria-hidden="true">
          <path d="M12 12a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Zm0 2c-4.42 0-8 2.24-8 5v.75A1.25 1.25 0 0 0 5.25 21h13.5A1.25 1.25 0 0 0 20 19.75V19c0-2.76-3.58-5-8-5Z" />
        </svg>
      </button>

      {/* 4. Tournaments (Trophy + blue badge 5 matching IMG_0290/0291/0292) */}
      <button
        type="button"
        onClick={() => onSelect('tournaments')}
        aria-label="Tournaments"
        className={`h-[48px] min-[340px]:h-[50px] flex items-center justify-center transition-colors cursor-pointer ${colorClass('tournaments')}`}
      >
        <span className="relative flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px]" fill="currentColor" aria-hidden="true">
            <path d="M19 4h-2V3H7v1H5a1 1 0 0 0-1 1v2.5A3.5 3.5 0 0 0 7.5 11h.17A5.01 5.01 0 0 0 11 13.9V17H8.5a.5.5 0 0 0-.5.5V19h8v-1.5a.5.5 0 0 0-.5-.5H13v-3.1A5.01 5.01 0 0 0 16.33 11h.17A3.5 3.5 0 0 0 20 7.5V5a1 1 0 0 0-1-1ZM6 7.5V6h1v3.08A1.5 1.5 0 0 1 6 7.5Zm12 0a1.5 1.5 0 0 1-1 1.58V6h1v1.5ZM7 20h10v1.5H7V20Z" />
          </svg>
          <span className="absolute -top-1.5 -right-2 min-[360px]:-top-2 min-[360px]:-right-2.5 min-w-[14px] h-[14px] min-[360px]:min-w-[17px] min-[360px]:h-[17px] px-0.5 min-[360px]:px-1 rounded-full bg-[#0095FF] text-white text-[9px] min-[360px]:text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
            5
          </span>
        </span>
      </button>

      {/* 5. More (Chat ellipsis bubble + blue badge 4 matching IMG_0290/0291/0292) */}
      <button
        type="button"
        onClick={() => onSelect('more')}
        aria-label="More"
        className={`h-[48px] min-[340px]:h-[50px] flex items-center justify-center transition-colors cursor-pointer ${colorClass('more')}`}
      >
        <span className="relative flex items-center justify-center">
          <svg viewBox="0 0 24 24" className="w-[20px] h-[20px] min-[340px]:w-[22px] min-[340px]:h-[22px]" fill="currentColor" aria-hidden="true">
            <path d="M5.5 4h13A2.5 2.5 0 0 1 21 6.5v9A2.5 2.5 0 0 1 18.5 18H9.2l-3.7 3.05a.75.75 0 0 1-1.23-.58V18A2.5 2.5 0 0 1 3 15.5v-9A2.5 2.5 0 0 1 5.5 4ZM8 12.25a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Zm4 0a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Zm4 0a1.25 1.25 0 1 0 0-2.5 1.25 1.25 0 0 0 0 2.5Z" />
          </svg>
          <span className="absolute -top-1.5 -right-2 min-[360px]:-top-2 min-[360px]:-right-2.5 min-w-[14px] h-[14px] min-[360px]:min-w-[17px] min-[360px]:h-[17px] px-0.5 min-[360px]:px-1 rounded-full bg-[#0095FF] text-white text-[9px] min-[360px]:text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
            4
          </span>
        </span>
      </button>
    </nav>
  );
};
