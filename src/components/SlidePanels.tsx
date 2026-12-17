import React, { useMemo, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Send,
  CheckCircle2,
  Info,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { AssetPair, TradeOrder } from '../types/trading';
import {
  AutoSignalItem,
  LeaderboardTrader,
  getAutoSignalsAtTime,
  getDailyLeaderboardCycle,
  getDemoLeaderboardForCycle,
  mergeLeaderboardWithVipOverrides,
} from '../data/signalsAndLeaderboard';
import { getLeaderboardFlagIcon } from '../data/countryFlags';
import type { PublicLeaderboardOverride } from '../firebase';
import { useSettings, formatTzHm } from '../context/SettingsContext';

interface SupportSlidePanelProps {
  onClose: () => void;
}

type SupportSubView = 'menu' | 'faq' | 'tutorials' | 'ticket';

export const SupportSlidePanel: React.FC<SupportSlidePanelProps> = ({ onClose }) => {
  const [subView, setSubView] = useState<SupportSubView>('menu');
  const [topic, setTopic] = useState('Trading & Chart Execution');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sentTickets, setSentTickets] = useState<
    Array<{ id: string; topic: string; subject: string; time: string }>
  >([]);
  const [sentSuccess, setSentSuccess] = useState(false);

  const { t } = useSettings();

  const handleSendTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSentTickets((prev) => [
      {
        id: `#TK-${Math.floor(100000 + Math.random() * 899999)}`,
        topic,
        subject: subject.trim() || 'Support inquiry',
        time: 'Just now (Demo)',
      },
      ...prev,
    ]);
    setSubject('');
    setMessage('');
    setSentSuccess(true);
    setTimeout(() => setSentSuccess(false), 3500);
  };

  return (
    <div className="fixed md:static inset-y-[46px] left-0 md:inset-auto w-[282px] sm:w-[292px] h-[calc(100vh-46px)] md:h-full bg-[#212534] border-r border-[#2C3144] flex flex-col justify-between shrink-0 z-30 shadow-2xl select-none">
      {/* Header */}
      <div className="px-5 pt-4 pb-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          {subView !== 'menu' && (
            <button
              type="button"
              onClick={() => {
                setSubView('menu');
                setSentSuccess(false);
              }}
              aria-label="Back to Help menu"
              className="text-[#8E96B0] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <h2 className="text-[17px] font-bold text-white">
            {subView === 'menu'
              ? t('helpTitle')
              : subView === 'faq'
              ? 'FAQ Database'
              : subView === 'tutorials'
              ? 'Tutorials'
              : 'Contact Support'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Help panel"
          className="text-[#7D859F] hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Menu */}
      {subView === 'menu' && (
        <>
          <div className="flex-1 flex flex-col justify-start px-5 overflow-y-auto dark-scroll">
            <button
              type="button"
              onClick={() => setSubView('faq')}
              className="py-7 flex flex-col items-center text-center gap-2.5 border-b border-[#2E3448] hover:bg-[#252A3C]/50 rounded-t-[6px] transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_faq.png"
                alt="FAQ"
                className="w-[30px] h-[30px] object-contain"
              />
              <div>
                <div className="text-[14px] font-bold text-white">FAQ</div>
                <div className="text-[11.5px] text-[#78809B] mt-0.5">Open the database</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubView('tutorials')}
              className="py-7 flex flex-col items-center text-center gap-2.5 border-b border-[#2E3448] hover:bg-[#252A3C]/50 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_tutorials.png"
                alt="Tutorials"
                className="w-[33px] h-[29px] object-contain"
              />
              <div>
                <div className="text-[14px] font-bold text-white">Tutorials</div>
                <div className="text-[11.5px] text-[#78809B] mt-0.5">Use the hints</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubView('ticket')}
              className="py-7 flex flex-col items-center text-center gap-2.5 hover:bg-[#252A3C]/50 rounded-b-[6px] transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_support.png"
                alt="Support"
                className="w-[29px] h-[33px] object-contain"
              />
              <div>
                <div className="text-[14px] font-bold text-white">Support</div>
                <div className="text-[11.5px] text-[#78809B] mt-0.5">Submit a ticket</div>
              </div>
            </button>
          </div>

          <div className="p-4 shrink-0">
            <div className="bg-[#272C3F] rounded-[6px] p-4 flex flex-col items-center text-center">
              <img
                src="/assets/icons/help_contact_badge.png"
                alt="Contact support"
                className="w-[28px] h-[28px] object-contain mb-2.5"
              />
              <div className="text-[12px] font-semibold text-[#D6DBE8] leading-snug">
                Didn&apos;t find an answer to
                <br />
                your question?
              </div>
              <button
                type="button"
                onClick={() => setSubView('ticket')}
                className="mt-1.5 text-[12px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
              >
                Contact support
              </button>
            </div>
          </div>
        </>
      )}

      {subView === 'faq' && (
        <div className="flex-1 px-4 pb-4 overflow-y-auto dark-scroll flex flex-col gap-2.5">
          {[
            [
              'How do I start trading on QUOTEX PRO?',
              'Choose an asset pair from the top + button, select your trade time and investment amount, then press Buy (Up) or Sell (Down).',
            ],
            [
              'How does Demo vs Live Account work?',
              'Practice safely with a refillable Demo balance or switch anytime to Live Account from the top-right balance dropdown.',
            ],
            [
              'How can I change my account currency?',
              'Open the Account menu from the header balance button and click CHANGE next to Currency to open the Exchange Form.',
            ],
            [
              'What is the minimum investment amount?',
              'You can open trades starting from $1 (or equivalent in your chosen currency) with payouts up to 95%.',
            ],
          ].map(([q, a]) => (
            <div
              key={q}
              className="p-3 rounded-[6px] bg-[#262B3D] border border-[#32384F] text-left"
            >
              <div className="text-[12px] font-bold text-white mb-1">{q}</div>
              <div className="text-[11px] text-[#8E96B0] leading-relaxed">{a}</div>
            </div>
          ))}
        </div>
      )}

      {subView === 'tutorials' && (
        <div className="flex-1 px-4 pb-4 overflow-y-auto dark-scroll flex flex-col gap-2.5">
          {[
            [
              '1. Select Pair & Payout',
              'Use the + button to add multiple currency/OTC pairs and monitor live payout %.',
            ],
            [
              '2. Pan & Zoom Chart',
              'Drag in all 4 directions smoothly, pinch or scroll to zoom, and double-click to snap back to live candles.',
            ],
            [
              '3. Switch Time & Presets',
              'Click the Time input box to pick 1m to 4h expiry presets or type any custom duration.',
            ],
            [
              '4. Set Price Alerts',
              'Hover on the chart right scale and click the white bell icon to set a live price alert.',
            ],
          ].map(([title, desc]) => (
            <div
              key={title}
              className="p-3 rounded-[6px] bg-[#262B3D] border border-[#32384F]"
            >
              <div className="text-[12px] font-bold text-[#0095FF] mb-1">{title}</div>
              <div className="text-[11px] text-[#B6BED4] leading-relaxed">{desc}</div>
            </div>
          ))}
        </div>
      )}

      {subView === 'ticket' && (
        <div className="flex-1 px-4 pb-4 overflow-y-auto dark-scroll flex flex-col gap-3">
          <form onSubmit={handleSendTicket} className="flex flex-col gap-2.5">
            <div className="text-[11px] text-[#8E96B0] leading-relaxed">
              Send a message to{' '}
              <span className="text-white font-semibold">QUOTEX PRO Support</span> (demo mode).
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#8E96B0] mb-1">
                Topic
              </label>
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full h-[34px] px-2.5 rounded-[5px] bg-[#1A1D29] border border-[#353C54] text-[12px] text-white focus:outline-none focus:border-[#0095FF]"
              >
                <option>Trading & Chart Execution</option>
                <option>Deposit / Withdrawal</option>
                <option>Account Verification</option>
                <option>Promo Codes & Bonuses</option>
              </select>
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#8E96B0] mb-1">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Brief subject..."
                className="w-full h-[34px] px-2.5 rounded-[5px] bg-[#1A1D29] border border-[#353C54] text-[12px] text-white placeholder-[#5D6580] focus:outline-none focus:border-[#0095FF]"
              />
            </div>

            <div>
              <label className="block text-[10.5px] font-semibold text-[#8E96B0] mb-1">
                Message
              </label>
              <textarea
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Write your support message here..."
                className="w-full p-2.5 rounded-[5px] bg-[#1A1D29] border border-[#353C54] text-[12px] text-white placeholder-[#5D6580] focus:outline-none focus:border-[#0095FF] resize-none"
              />
            </div>

            <button
              type="submit"
              className="h-[36px] rounded-[5px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12.5px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Message</span>
            </button>

            {sentSuccess && (
              <div className="p-2.5 rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#13C264] text-[11px] font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Demo support ticket submitted to quotexpro@support.mail</span>
              </div>
            )}
          </form>

          {sentTickets.length > 0 && (
            <div className="pt-2 border-t border-[#2E3448] flex flex-col gap-2">
              <div className="text-[10.5px] font-bold text-[#7D859F] uppercase">
                Recent Tickets (Demo)
              </div>
              {sentTickets.map((tk) => (
                <div
                  key={tk.id}
                  className="p-2.5 rounded-[5px] bg-[#262B3D] border border-[#32384F] text-[11px]"
                >
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>{tk.id}</span>
                    <span className="text-[#0FAF59] text-[10px]">Open</span>
                  </div>
                  <div className="text-[#B6BED4] truncate mt-0.5">{tk.subject}</div>
                  <div className="text-[#78809B] text-[10px] mt-0.5">
                    {tk.topic} · {tk.time}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

interface MoreSlidePanelProps {
  allPairs: AssetPair[];
  utcNowMs: number;
  accountId: string;
  userNickname: string;
  userCountry: string;
  userAvatarUrl?: string | null;
  currencySymbol: string;
  liveCycleTrades: TradeOrder[];
  vipLeaderboardOverrides: PublicLeaderboardOverride[];
  currentAuthUid: string | null;
  personalResetAtMs?: number;
  globalRefreshAtMs?: number;
  leaderboardRefreshNonce?: number;
  onClose: () => void;
  onOpenAnalytics: () => void;
  onExecuteSignal: (signal: AutoSignalItem) => void;
}

type MoreSubMode = 'menu' | 'leaderboard' | 'signals';

const formatUtcHm = (ms: number) => {
  const d = new Date(ms);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(
    d.getUTCMinutes()
  ).padStart(2, '0')}`;
};

export const MoreSlidePanel: React.FC<MoreSlidePanelProps> = ({
  allPairs,
  utcNowMs,
  accountId,
  userNickname,
  userCountry,
  userAvatarUrl,
  currencySymbol,
  liveCycleTrades,
  vipLeaderboardOverrides,
  currentAuthUid,
  personalResetAtMs = 0,
  globalRefreshAtMs = 0,
  leaderboardRefreshNonce = 0,
  onClose,
  onOpenAnalytics,
  onExecuteSignal,
}) => {
  const { settings, t } = useSettings();
  const [subMode, setSubMode] = useState<MoreSubMode>('menu');
  const [showRatingInfo, setShowRatingInfo] = useState(false);
  const [showSignalsInfo, setShowSignalsInfo] = useState(false);
  const [inspectedTrader, setInspectedTrader] = useState<LeaderboardTrader | null>(null);
  const [placedSignalIds, setPlacedSignalIds] = useState<Record<string, boolean>>({});
  const [pendingConfirmSignal, setPendingConfirmSignal] = useState<AutoSignalItem | null>(null);

  // Daily 06:00 AM -> 06:00 AM local timezone Leaderboard calculation
  const cycleInfo = useMemo(
    () => getDailyLeaderboardCycle(utcNowMs, settings.timezoneOffsetMin),
    [utcNowMs, settings.timezoneOffsetMin]
  );
  const userTradeCutoffMs = Math.max(
    cycleInfo.cycleStartMs,
    personalResetAtMs,
    globalRefreshAtMs
  );
  const overrideCutoffMs = Math.max(cycleInfo.cycleStartMs, globalRefreshAtMs);
  const effectiveCycleSeed = cycleInfo.cycleIndex + leaderboardRefreshNonce * 17;

  const demoTraders = useMemo(
    () => getDemoLeaderboardForCycle(effectiveCycleSeed),
    [effectiveCycleSeed]
  );

  const userLiveStats = useMemo(() => {
    const settled = liveCycleTrades.filter(
      (t) =>
        (t.status === 'won' || t.status === 'lost') &&
        t.expiryTime >= userTradeCutoffMs &&
        t.expiryTime < cycleInfo.cycleEndMs
    );

    const tradesPnl = settled.reduce((sum, t) => sum + (t.profit ?? 0), 0);
    const netProfit = settled.length > 0 ? Number(tradesPnl.toFixed(2)) : 0;
    const profitableCount = settled.filter((t) => (t.profit ?? 0) > 0).length;
    const avgProfit =
      settled.length > 0 ? Number((netProfit / settled.length).toFixed(2)) : 0;
    const minTrade =
      settled.length > 0 ? Math.min(...settled.map((t) => t.amount)) : 0;
    const maxTrade =
      settled.length > 0 ? Math.max(...settled.map((t) => t.amount)) : 0;

    return {
      tradesCount: settled.length,
      profitableTrades: profitableCount,
      netProfit,
      avgProfit,
      minTrade,
      maxTrade,
    };
  }, [liveCycleTrades, userTradeCutoffMs, cycleInfo.cycleEndMs]);

  const {
    rankedList,
    userRank,
    userDisplayProfit,
    userDisplayCountry,
    userDisplayName,
    userDisplayAvatar,
  } = useMemo(() => {
    const nick = userNickname.trim() || `#${accountId}`;
    return mergeLeaderboardWithVipOverrides({
      demoTraders,
      vipOverrides: vipLeaderboardOverrides,
      currentAuthUid,
      cycleIndex: effectiveCycleSeed,
      cycleStartMs: overrideCutoffMs,
      currentUser: {
        accountId,
        name: nick,
        country: userCountry || 'Bangladesh',
        avatarUrl: userAvatarUrl,
        netProfit: userLiveStats.netProfit,
        tradesCount: userLiveStats.tradesCount,
        profitableTrades: userLiveStats.profitableTrades,
        avgProfit: userLiveStats.avgProfit,
        minTrade: userLiveStats.minTrade,
        maxTrade: userLiveStats.maxTrade,
      },
    });
  }, [
    demoTraders,
    vipLeaderboardOverrides,
    currentAuthUid,
    effectiveCycleSeed,
    overrideCutoffMs,
    accountId,
    userNickname,
    userCountry,
    userAvatarUrl,
    userLiveStats,
  ]);

  const activeSignals = useMemo(
    () => getAutoSignalsAtTime(utcNowMs, allPairs),
    [Math.floor(utcNowMs / 1000), allPairs]
  );

  const fmtMoney = (amt: number, forceSign = false) => {
    const abs = Math.abs(amt).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (amt < 0) return `-${currencySymbol}${abs}`;
    if (forceSign && amt > 0) return `+${currencySymbol}${abs}`;
    return `${currencySymbol}${abs}`;
  };

  return (
    <div className="fixed md:static inset-y-[46px] left-0 md:inset-auto w-[268px] sm:w-[280px] h-[calc(100vh-46px)] md:h-full bg-[#1E2231] border-r border-[#2C3144] flex flex-col shrink-0 z-30 shadow-2xl select-none relative">
      {/* MENU VIEW (More -> Analytics / TOP / Signals) */}
      {subMode === 'menu' && (
        <>
          <div className="px-4 pt-4 pb-3 flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-white">{t('moreTitle')}</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close More panel"
              className="text-[#7D859F] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-4 flex flex-col gap-3">
            {[
              { id: 'analytics', label: t('analyticsTitle'), icon: '/assets/icons/more_analytics.png' },
              { id: 'top', label: t('topTitle'), icon: '/assets/icons/more_top.png' },
              { id: 'signals', label: t('signalsTitle'), icon: '/assets/icons/more_signals.png' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'analytics') onOpenAnalytics();
                  else if (item.id === 'top') setSubMode('leaderboard');
                  else if (item.id === 'signals') setSubMode('signals');
                }}
                className="w-full h-[56px] px-4 rounded-[6px] bg-[#282D3E] hover:bg-[#31384D] transition-colors flex items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-3.5">
                  <img
                    src={item.icon}
                    alt={item.label}
                    className="w-[32px] h-[20px] object-contain shrink-0"
                  />
                  <span className="text-[13.5px] font-bold text-white">{item.label}</span>
                </div>
                <ChevronRight className="w-4 h-4 text-[#8E96B0] group-hover:text-white transition-colors shrink-0" />
              </button>
            ))}
          </div>
        </>
      )}

      {/* TOP -> LEADER BOARD OF THE DAY */}
      {subMode === 'leaderboard' && (
        <>
          {/* Header matching reference 280px panel */}
          <div className="px-3.5 pt-3 pb-2 flex items-start justify-between shrink-0">
            <div className="flex items-start gap-2">
              <button
                type="button"
                onClick={() => {
                  setInspectedTrader(null);
                  setSubMode('menu');
                }}
                aria-label="Back to More"
                className="mt-1 text-[#8E96B0] hover:text-white cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-[15px] h-[15px]" />
              </button>
              <div>
                <h2 className="text-[17px] font-bold text-white leading-[1.15]">
                  {t('leaderboardTitle')}
                </h2>
                <div className="text-[10.5px] font-medium text-[#7D859F] leading-tight mt-0.5">
                  {t('ofTheDay')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Leader Board"
              className="text-[#7D859F] hover:text-white cursor-pointer mt-1 transition-colors"
            >
              <X className="w-[14px] h-[14px]" />
            </button>
          </div>

          {/* Current User Summary Card */}
          <div className="px-3.5 pb-2 shrink-0">
            <div
              onClick={() => {
                const meInList = rankedList.find((r) => r.isCurrentUser);
                setInspectedTrader((prev) =>
                  prev?.isCurrentUser
                    ? null
                    : meInList ?? {
                        rank: userRank ?? 0,
                        name: userDisplayName,
                        country: userDisplayCountry,
                        flagIcon: getLeaderboardFlagIcon(userDisplayCountry),
                        avatarIcon: userDisplayAvatar,
                        profit: userDisplayProfit,
                        tradesCount: userLiveStats.tradesCount,
                        profitableTrades: userLiveStats.profitableTrades,
                        avgProfit: userLiveStats.avgProfit,
                        minTrade: userLiveStats.minTrade,
                        maxTrade: userLiveStats.maxTrade,
                        isCurrentUser: true,
                      }
                );
              }}
              className="rounded-[6px] bg-[#252A3C] border border-[#2F364C] hover:border-[#3D4663] px-3 py-2.5 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#31384D] relative">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={getLeaderboardFlagIcon(userDisplayCountry)}
                    alt={userDisplayCountry}
                    className="w-[16px] h-[16px] rounded-full object-cover shrink-0"
                  />
                  <span className="text-[12px] font-semibold text-[#EBEEF5] break-words leading-tight">
                    {userDisplayName}
                  </span>
                </div>
                <span
                  className={`text-[12px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                    userDisplayProfit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                  }`}
                >
                  {fmtMoney(userDisplayProfit)}
                </span>
                <span
                  className={`absolute left-0 -bottom-[1px] w-[16px] h-[1.5px] rounded-full ${
                    userDisplayProfit < 0 ? 'bg-[#EC5543]' : 'bg-[#0FAF59]'
                  }`}
                />
              </div>
              <div className="pt-2 flex items-center justify-start text-[10.5px]">
                <div>
                  <span className="text-[#8E96B0] font-medium">Your position:</span>
                  <span className="font-bold text-white tabular-nums ml-1.5">
                    {userRank !== null ? userRank.toLocaleString('en-US') : '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* How does this rating work? */}
            <button
              type="button"
              onClick={() => setShowRatingInfo((v) => !v)}
              className="mt-2 w-full h-[36px] rounded-[5px] bg-[#1C273F] hover:bg-[#212F4C] border border-[#263554] flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/more/lb_gift_box.png"
                alt="Rating Info"
                className="w-[16px] h-[15px] object-contain"
              />
              <span className="text-[11px] font-bold text-[#0095FF]">
                How does this rating work?
              </span>
            </button>

            {showRatingInfo && (
              <div className="mt-2 p-2.5 rounded-[5px] bg-[#182033] border border-[#2A3B5C] text-[10px] text-[#B6BED4] leading-relaxed">
                Leaderboard ranks top 20 daily traders and refreshes automatically every morning at
                06:00 AM. Demo Account trades do not affect your leaderboard balance. Click any
                trader to inspect their stats.
              </div>
            )}
          </div>

          {/* Leaderboard Top 20 Rows (247px x 44px exact row geometry) */}
          <div className="flex-1 overflow-y-auto dark-scroll px-3 pr-1.5 pb-3">
            {rankedList.map((tr) => {
              const isHighlighted = inspectedTrader?.name === tr.name || tr.isCurrentUser;
              return (
                <button
                  key={`${tr.rank}-${tr.name}`}
                  type="button"
                  onMouseEnter={() => setInspectedTrader(tr)}
                  onClick={() =>
                    setInspectedTrader((prev) => (prev?.name === tr.name ? null : tr))
                  }
                  className={`w-full min-h-[44px] py-1.5 px-1.5 rounded-[4px] border-b border-[#252A3B] flex items-center justify-between gap-1.5 text-left transition-colors cursor-pointer ${
                    isHighlighted ? 'bg-[#272D40]' : 'hover:bg-[#24293A]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0 flex-1">
                    {/* Rank Medal / Number */}
                    <div className="w-[16px] flex items-center justify-center shrink-0">
                      {tr.rank === 1 ? (
                        <img
                          src="/assets/icons/more/lb_medal_1.png"
                          alt="#1"
                          className="w-[16px] h-[16px] object-contain"
                        />
                      ) : tr.rank === 2 ? (
                        <img
                          src="/assets/icons/more/lb_medal_2.png"
                          alt="#2"
                          className="w-[15px] h-[15px] object-contain"
                        />
                      ) : tr.rank === 3 ? (
                        <img
                          src="/assets/icons/more/lb_medal_3.png"
                          alt="#3"
                          className="w-[15px] h-[16px] object-contain"
                        />
                      ) : (
                        <span className="text-[10.5px] font-semibold text-[#7D859F] tabular-nums">
                          {tr.rank}
                        </span>
                      )}
                    </div>

                    {/* Overlapping Country Flag + Avatar */}
                    <div className="flex items-center shrink-0 -space-x-1.5">
                      <img
                        src={tr.flagIcon}
                        alt={tr.country}
                        className="w-[15px] h-[15px] rounded-full object-cover border border-[#1E2231] z-10"
                      />
                      <img
                        src={tr.avatarIcon}
                        alt={tr.name}
                        className="w-[17px] h-[17px] rounded-full object-cover border border-[#1E2231]"
                      />
                    </div>

                    <span
                      className={`text-[10.5px] font-medium leading-[1.2] break-words min-w-0 ${
                        tr.isCurrentUser ? 'text-[#3DB1FF]' : 'text-[#EBEEF5]'
                      }`}
                    >
                      {tr.name}
                    </span>
                  </div>

                  <span
                    className={`text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0 ${
                      tr.profit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                    }`}
                  >
                    {tr.profitDisplay ?? fmtMoney(tr.profit)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Floating Trader Detail Popover matching Screenshot 013622 */}
          {inspectedTrader && (
            <div className="fixed md:absolute left-4 right-4 md:right-auto md:left-[calc(100%+12px)] top-[180px] md:top-[165px] md:w-[272px] bg-[#282D3E] border border-[#363D54] rounded-[8px] p-4 shadow-2xl z-50">
              <button
                type="button"
                onClick={() => setInspectedTrader(null)}
                aria-label="Close trader details"
                className="md:hidden absolute top-2.5 right-2.5 text-[#8E96B0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-3 pb-3.5 border-b border-[#343B50]">
                <img
                  src={inspectedTrader.avatarIcon}
                  alt={inspectedTrader.name}
                  className="w-[38px] h-[38px] rounded-full object-cover border border-[#444C66] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#8E96B0]">{inspectedTrader.country}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[14px] font-extrabold text-white truncate">
                      {inspectedTrader.name}
                    </span>
                    <img
                      src="/assets/icons/more/lb_diamond.png"
                      alt="VIP"
                      className="w-[15px] h-[13px] object-contain shrink-0"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-4 gap-y-3.5 pt-3.5">
                <div>
                  <div className="text-[14.5px] font-extrabold text-white tabular-nums">
                    {inspectedTrader.tradesCount}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Trades count</div>
                </div>
                <div>
                  <div className="text-[14.5px] font-extrabold text-white tabular-nums">
                    {inspectedTrader.profitableTrades}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Profitable trades</div>
                </div>
                <div>
                  <div
                    className={`text-[14.5px] font-extrabold tabular-nums ${
                      inspectedTrader.profit < 0 ? 'text-[#FF4D4F]' : 'text-white'
                    }`}
                  >
                    {inspectedTrader.profitDisplay ?? fmtMoney(inspectedTrader.profit)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Trades profit</div>
                </div>
                <div>
                  <div
                    className={`text-[14.5px] font-extrabold tabular-nums ${
                      inspectedTrader.avgProfit < 0 ? 'text-[#FF4D4F]' : 'text-white'
                    }`}
                  >
                    {fmtMoney(inspectedTrader.avgProfit)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Average profit</div>
                </div>
                <div>
                  <div className="text-[14.5px] font-extrabold text-white tabular-nums">
                    {fmtMoney(inspectedTrader.minTrade)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Min trade amount</div>
                </div>
                <div>
                  <div className="text-[14.5px] font-extrabold text-white tabular-nums">
                    {fmtMoney(inspectedTrader.maxTrade)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Max trade amount</div>
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* SIGNALS -> TRADING SIGNALS (Screenshot 013647) */}
      {subMode === 'signals' && (
        <>
          {/* Header */}
          <div className="px-4 pt-3.5 pb-2.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSubMode('menu')}
                aria-label="Back to More"
                className="text-[#8E96B0] hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <h2 className="text-[16px] font-bold text-white">Trading Signals</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Trading Signals"
              className="text-[#7D859F] hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* ABOUT SIGNALS + CURRENT SIGNALS */}
          <div className="px-3.5 pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSignalsInfo((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1B253B] border border-[#253555] hover:bg-[#22304D] text-[10px] font-bold tracking-[0.04em] text-[#0095FF] cursor-pointer"
            >
              <Info className="w-3.5 h-3.5" />
              <span>ABOUT SIGNALS</span>
            </button>

            {showSignalsInfo && (
              <div className="mt-2 p-2.5 rounded-[5px] bg-[#182033] border border-[#2A3B5C] text-[10.5px] text-[#B6BED4] leading-relaxed">
                Auto signals run strictly on 5-minute intervals across randomized pairs. When a 5m
                signal starts, the live market trends in the predicted direction while preserving
                realistic candle volatility.
              </div>
            )}

            <div className="flex items-center gap-1.5 mt-3">
              <span className="w-[6px] h-[6px] rounded-full bg-[#0FAF59] animate-pulse" />
              <span className="text-[10.5px] font-bold text-[#0FAF59] tracking-[0.04em]">
                CURRENT SIGNALS
              </span>
            </div>
          </div>

          {/* 5-Minute Signal Cards */}
          <div className="flex-1 overflow-y-auto dark-scroll px-3.5 pb-4 flex flex-col gap-2.5">
            {activeSignals.map((sig) => {
              const payoutAmt = Number(
                (sig.investment * (1 + sig.pair.payout5m / 100)).toFixed(2)
              );
              const isStarted = utcNowMs >= sig.startTimeMs;
              const isEnded = utcNowMs >= sig.endTimeMs;
              const remainingMs = isStarted
                ? Math.max(0, sig.endTimeMs - utcNowMs)
                : Math.max(0, sig.startTimeMs - utcNowMs);
              const remMin = Math.floor(remainingMs / 60_000);
              const remSec = Math.floor((remainingMs % 60_000) / 1000);
              const timeBadge = isEnded
                ? 'Closed'
                : isStarted
                ? `LIVE ${String(remMin).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`
                : `IN ${String(remMin).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
              const wasPlaced = Boolean(placedSignalIds[sig.id]);

              return (
                <div
                  key={sig.id}
                  className="bg-[#252A3C] border border-[#2F364C] rounded-[6px] p-3 flex flex-col gap-2"
                >
                  {/* Pair + Scheduled Time */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={sig.pair.icon}
                        alt={sig.pair.symbol}
                        className="w-[18px] h-[18px] rounded-full object-contain shrink-0"
                      />
                      <span className="text-[12.5px] font-bold text-white truncate">
                        {sig.pair.symbol}
                      </span>
                    </div>
                    <span className="text-[11.5px] font-bold text-[#0095FF] tabular-nums shrink-0">
                      {formatTzHm(sig.startTimeMs, settings.timezoneOffsetMin)}
                    </span>
                  </div>

                  {/* Investment + Direction Arrow + Payout */}
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#8E96B0]">{t('investment')}</span>
                      <span className="font-bold text-white tabular-nums">
                        {sig.investment} {currencySymbol}
                      </span>
                      {sig.direction === 'buy' ? (
                        <ArrowUp className="w-3.5 h-3.5 text-[#0FAF59] stroke-[2.75]" />
                      ) : (
                        <ArrowDown className="w-3.5 h-3.5 text-[#FF4D4F] stroke-[2.75]" />
                      )}
                    </div>
                    <div>
                      <span className="text-[#8E96B0]">{t('payout')} </span>
                      <span className="font-bold text-white tabular-nums">
                        {payoutAmt} {currencySymbol}
                      </span>
                    </div>
                  </div>

                  {/* Deal time: 5m + Live Status */}
                  <div className="flex items-center justify-between text-[11px]">
                    <div>
                      <span className="text-[#8E96B0]">Deal time </span>
                      <span className="font-bold text-white">5m</span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-[1px] rounded-[3px] tabular-nums ${
                        isStarted
                          ? 'bg-[#0FAF59]/15 text-[#13C264]'
                          : 'bg-[#0095FF]/15 text-[#3DB1FF]'
                      }`}
                    >
                      {timeBadge}
                    </span>
                  </div>

                  {/* Place Trade Button */}
                  <button
                    type="button"
                    onClick={() => {
                      if (!settings.skipSignalConfirmation) {
                        setPendingConfirmSignal(sig);
                        return;
                      }
                      onExecuteSignal(sig);
                      setPlacedSignalIds((prev) => ({ ...prev, [sig.id]: true }));
                    }}
                    className={`mt-0.5 h-[33px] w-full rounded-[5px] text-[12px] font-bold transition-colors cursor-pointer ${
                      wasPlaced
                        ? 'bg-[#0FAF59] hover:bg-[#13C264] text-white'
                        : 'bg-[#363C51] hover:bg-[#0095FF] text-white'
                    }`}
                  >
                    {wasPlaced ? t('tradePlaced') : t('placeTrade')}
                  </button>
                </div>
              );
            })}
          </div>

          {pendingConfirmSignal && (
            <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4">
              <div className="w-full max-w-[300px] bg-[#212534] border border-[#353C54] rounded-[8px] p-4 shadow-2xl">
                <h3 className="text-[15px] font-bold text-white mb-3">
                  {t('confirmSignalTitle')}
                </h3>
                <div className="space-y-2 text-[12px] mb-4">
                  <div className="flex justify-between">
                    <span className="text-[#8E96B0]">{t('tradePair')}</span>
                    <span className="font-bold text-white">{pendingConfirmSignal.pair.symbol}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E96B0]">{t('directionLabel')}:</span>
                    <span
                      className={`font-bold uppercase ${
                        pendingConfirmSignal.direction === 'buy'
                          ? 'text-[#0FAF59]'
                          : 'text-[#EC5543]'
                      }`}
                    >
                      {pendingConfirmSignal.direction === 'buy' ? t('buy') : t('sell')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#8E96B0]">{t('investment')}:</span>
                    <span className="font-bold text-white tabular-nums">
                      {pendingConfirmSignal.investment} {currencySymbol}
                    </span>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPendingConfirmSignal(null)}
                    className="flex-1 h-[36px] rounded-[5px] bg-[#363C51] hover:bg-[#464F68] text-white text-[12.5px] font-bold cursor-pointer"
                  >
                    {t('cancelBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const sig = pendingConfirmSignal;
                      setPendingConfirmSignal(null);
                      onExecuteSignal(sig);
                      setPlacedSignalIds((prev) => ({ ...prev, [sig.id]: true }));
                    }}
                    className="flex-1 h-[36px] rounded-[5px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12.5px] font-bold cursor-pointer"
                  >
                    {t('confirmBtn')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
