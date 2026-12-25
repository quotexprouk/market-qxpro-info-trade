import React, { useState } from 'react';
import { X } from 'lucide-react';
import { GlobalNotificationRecord } from '../firebase';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  promoCode?: string;
  subNote?: string;
  timestamp: string;
  banner?: string;
  unread: boolean;
  action?: 'deposit' | 'trader2026' | 'tournaments';
  isGlobalBroadcast?: boolean;
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-winter-100',
    title: '❄️ Kick Off the Winter Weekend with a 100% Deposit Bonus!',
    body: 'Deposit $50 or more using promo code',
    promoCode: 'WINTER100',
    subNote: '⏱️ Hurry up, the number of promo code activations is limited!',
    timestamp: '11/12/2026 20:22',
    banner: '/assets/icons/notif_weekend_bonus.png',
    unread: true,
    action: 'deposit',
  },
  {
    id: 'notif-trader-race-2026',
    title: '🏆 Still Time to Join the Race — Trader of the Year 2026',
    body: 'Compete for a share of the $300,000 prize pool! 100 winners and extra gifts for active participants.',
    timestamp: '10/12/2026 16:40',
    banner: '/assets/icons/notif_join_race.png',
    unread: true,
    action: 'trader2026',
  },
  {
    id: 'notif-bdt-payout',
    title: '📈 USD/BDT (OTC) Profitability Boosted to 95%',
    body: 'Higher returns are now active on USD/BDT (OTC) for 1-minute and 5-minute digital trades.',
    timestamp: '14/12/2026 17:15',
    unread: false,
  },
  {
    id: 'notif-crypto-otc',
    title: '⚡ New Crypto OTC Markets Live on QUOTEX PRO',
    body: 'Trade Chainlink (OTC), Avalanche (OTC), Toncoin (OTC), and Cosmos (OTC) 24/7 with up to 93% payout.',
    timestamp: '12/12/2026 14:10',
    unread: false,
  },
  {
    id: 'notif-security-update',
    title: '🛡️ Platform Execution & Withdrawal Speed Upgrade',
    body: 'Live order matching latency improved and instant withdrawal processing enabled for verified accounts.',
    timestamp: '09/12/2026 09:30',
    unread: false,
  },
];

interface NotificationsPopoverProps {
  alerts: Array<{ id: string; symbol: string; price: number }>;
  globalNotifications?: GlobalNotificationRecord[];
  unreadCount: number;
  readIds: Record<string, boolean>;
  allRead: boolean;
  onMarkAllRead: () => void;
  onMarkOneRead: (id: string) => void;
  onAction: (action: 'deposit' | 'trader2026' | 'tournaments') => void;
  onClose?: () => void;
}

export const NotificationsPopover: React.FC<NotificationsPopoverProps> = ({
  alerts,
  globalNotifications = [],
  unreadCount,
  readIds,
  allRead,
  onMarkAllRead,
  onMarkOneRead,
  onAction,
  onClose,
}) => {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const combinedNotifications: NotificationItem[] = [
    ...globalNotifications.map((gn) => ({
      id: gn.id,
      title: gn.title,
      body: gn.body,
      promoCode: gn.promoCode || undefined,
      subNote: gn.subNote || undefined,
      timestamp: gn.timestampStr,
      banner: gn.banner || undefined,
      unread: true,
      action: gn.action !== 'none' ? gn.action : undefined,
      isGlobalBroadcast: true,
    })),
    ...INITIAL_NOTIFICATIONS,
  ];

  const handleMarkAll = () => {
    onMarkAllRead();
  };

  const handleItemClick = (item: NotificationItem) => {
    const isItemUnread =
      (item.isGlobalBroadcast ? !readIds[item.id] : !allRead && item.unread && !readIds[item.id]);
    if (isItemUnread) {
      onMarkOneRead(item.id);
    }
    if (item.action) {
      onAction(item.action);
    } else {
      setExpandedId((cur) => (cur === item.id ? null : item.id));
    }
  };

  return (
    <div className="w-full md:w-[540px] lg:w-[563px] bg-[#1D1F2D] border border-[#2C3145] rounded-[8px] shadow-[0_20px_50px_rgba(0,0,0,0.65)] overflow-hidden text-white select-none">
      {/* Top Panel Header matching screenshot */}
      <div className="h-[56px] md:h-[60px] px-4 md:px-5 bg-[#212634] border-b border-[#2C3245] flex items-center justify-between gap-3">
        <span className="text-[15px] font-bold text-white tracking-[0.01em]">
          Notifications
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleMarkAll}
            className="mob-press text-[11px] font-bold tracking-[0.04em] text-[#0095FF] hover:text-[#33ACFF] uppercase transition-colors cursor-pointer"
          >
            MARK ALL AS READ
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="md:hidden mob-press w-[28px] h-[28px] rounded-[5px] bg-[#2B3144] hover:bg-[#363E56] text-[#B8C0D6] hover:text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4 stroke-[2.2]" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Notifications List */}
      <div className="max-h-[72vh] md:max-h-[580px] overflow-y-auto dark-scroll divide-y divide-[#282C3D]">
        {/* Any newly added live chart price alerts appear at top */}
        {alerts.map((al) => (
          <div
            key={al.id}
            className="px-5 py-4 flex items-start gap-4 hover:bg-[#222637] transition-colors"
          >
            <img
              src="/assets/icons/notif_promo_icon.png"
              alt="Alert"
              className="w-[42px] h-[42px] shrink-0 object-contain"
            />
            <div className="flex-1 min-w-0">
              <div className="text-[13.5px] font-bold text-white leading-snug">
                🔔 Price Alert Active: {al.symbol}
              </div>
              <p className="text-[12.5px] text-[#C8CEE0] mt-1 leading-relaxed">
                Alert target set at{' '}
                <span className="font-mono-num font-bold text-[#0095FF]">{al.price}</span>. You
                will be notified when the live quote reaches this level.
              </p>
              <div className="text-[11.5px] text-[#7A829B] mt-2">Just now</div>
            </div>
            {unreadCount > 0 && (
              <span className="w-[7px] h-[7px] rounded-full bg-[#E64D3D] shrink-0 mt-1.5" />
            )}
          </div>
        ))}

        {/* Platform Notification Cards (Admin Broadcasts first, then defaults) */}
        {combinedNotifications.map((item) => {
          const isUnread = item.isGlobalBroadcast
            ? !readIds[item.id]
            : unreadCount > 0 && !allRead && item.unread && !readIds[item.id];
          const isExpanded = expandedId === item.id;
          return (
            <div
              key={item.id}
              onClick={() => handleItemClick(item)}
              className={`px-5 py-4 flex items-start gap-4 hover:bg-[#222637] transition-colors cursor-pointer ${
                item.isGlobalBroadcast && isUnread ? 'bg-[#1F2538]/70' : ''
              }`}
            >
              {/* Left 42x42 dark circle + blue icon matching screenshot */}
              <img
                src="/assets/icons/notif_promo_icon.png"
                alt="Update"
                className="w-[42px] h-[42px] shrink-0 object-contain"
              />

              {/* Center Banner + Update Details */}
              <div className="flex-1 min-w-0">
                {item.isGlobalBroadcast && (
                  <span className="inline-block mb-1.5 px-1.5 py-[2px] rounded-[3px] bg-[#0095FF]/18 border border-[#0095FF]/40 text-[#4DB8FF] text-[9.5px] font-extrabold tracking-[0.04em] uppercase">
                    Official Update
                  </span>
                )}

                {item.banner && (
                  <div className="w-full max-w-[382px] rounded-[6px] overflow-hidden mb-3 border border-white/5">
                    <img
                      src={item.banner}
                      alt={item.title}
                      className="w-full h-auto block object-cover"
                    />
                  </div>
                )}

                <div className="text-[13.5px] font-bold text-white leading-[1.4] break-words">
                  {item.title}
                </div>

                <p className="text-[12.5px] text-[#CFD5E6] leading-[1.5] mt-2 break-words whitespace-pre-wrap">
                  {item.body}{' '}
                  {item.promoCode && (
                    <>
                      <span className="font-bold text-white">{item.promoCode}</span>
                      {item.isGlobalBroadcast ? '' : ' and get a 100% bonus on the amount deposited.'}
                    </>
                  )}
                </p>

                {item.subNote && (
                  <p className="text-[12.5px] text-[#CFD5E6] leading-[1.5] mt-2.5 break-words">
                    {item.subNote}
                  </p>
                )}

                {isExpanded && !item.action && (
                  <div className="mt-2.5 p-2.5 rounded-[5px] bg-[#252A3D] border border-[#323850] text-[12px] text-[#AEB6CC]">
                    Update verified for your QUOTEX PRO account. All platform announcements and market updates are active immediately.
                  </div>
                )}

                <div className="text-[11.5px] text-[#7D859E] mt-2.5 tabular-nums">
                  {item.timestamp}
                </div>
              </div>

              {/* Right Red Unread Indicator Dot */}
              <div className="w-[10px] flex justify-end shrink-0 pt-1.5">
                {isUnread && <span className="w-[7px] h-[7px] rounded-full bg-[#E64D3D]" />}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
