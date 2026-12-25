import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  formatLeaderboardPosition,
  getAutoSignalsAtTime,
  getDailyLeaderboardCycle,
  getDemoLeaderboardForCycle,
  mergeLeaderboardWithVipOverrides,
} from '../data/signalsAndLeaderboard';
import { getLeaderboardFlagIcon } from '../data/countryFlags';
import type { PublicLeaderboardOverride } from '../firebase';
import { useSettings, formatTzHm } from '../context/SettingsContext';
import { MobileBottomNav, MobileNavKey } from './MobileBottomNav';

interface SupportSlidePanelProps {
  onClose: () => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
  onStartInteractiveTutorial?: () => void;
}

type SupportSubView = 'menu' | 'faq' | 'tutorials' | 'ticket';

export const SupportSlidePanel: React.FC<SupportSlidePanelProps> = ({
  onClose,
  onMobileNavSelect,
  onStartInteractiveTutorial,
}) => {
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
    <div className="slide-panel-120fps fixed md:static inset-0 md:inset-auto w-full md:w-[292px] h-full bg-[#1C1F2D] md:bg-[#212534] md:border-r md:border-[#2C3144] flex flex-col justify-between shrink-0 z-40 md:z-30 shadow-2xl select-none">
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
          <h2 className="text-[22px] md:text-[17px] font-bold text-white leading-tight">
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
          className="text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1"
        >
          <X className="w-5 h-5 md:w-4 md:h-4" />
        </button>
      </div>

      {/* Main Menu — exact vertical rhythm matching IMG_0291_615a7471.PNG on mobile */}
      {subView === 'menu' && (
        <>
          <div className="flex-1 flex flex-col justify-evenly md:justify-start px-7 md:px-5 overflow-y-auto dark-scroll">
            <button
              type="button"
              onClick={() => setSubView('faq')}
              className="py-8 md:py-7 flex flex-col items-center text-center gap-3 md:gap-2.5 border-b border-[#3A4052] md:border-[#2E3448] hover:bg-[#252A3C]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_faq.png"
                alt="FAQ"
                className="w-[34px] h-[34px] md:w-[30px] md:h-[30px] object-contain"
              />
              <div>
                <div className="text-[18px] md:text-[14px] font-bold text-white">FAQ</div>
                <div className="text-[14px] md:text-[11.5px] text-[#6E768E] md:text-[#78809B] mt-1 md:mt-0.5">
                  Open the database
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubView('tutorials')}
              className="py-8 md:py-7 flex flex-col items-center text-center gap-3 md:gap-2.5 border-b border-[#3A4052] md:border-[#2E3448] hover:bg-[#252A3C]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_tutorials.png"
                alt="Tutorials"
                className="w-[36px] h-[32px] md:w-[33px] md:h-[29px] object-contain"
              />
              <div>
                <div className="text-[18px] md:text-[14px] font-bold text-white">Tutorials</div>
                <div className="text-[14px] md:text-[11.5px] text-[#6E768E] md:text-[#78809B] mt-1 md:mt-0.5">
                  Use the hints
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setSubView('ticket')}
              className="py-8 md:py-7 flex flex-col items-center text-center gap-3 md:gap-2.5 hover:bg-[#252A3C]/40 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/help_support.png"
                alt="Support"
                className="w-[32px] h-[36px] md:w-[29px] md:h-[33px] object-contain"
              />
              <div>
                <div className="text-[18px] md:text-[14px] font-bold text-white">Support</div>
                <div className="text-[14px] md:text-[11.5px] text-[#6E768E] md:text-[#78809B] mt-1 md:mt-0.5">
                  Submit a ticket
                </div>
              </div>
            </button>
          </div>

          <div className="px-6 pb-5 pt-2 md:p-4 shrink-0">
            <div className="bg-[#202433] md:bg-[#272C3F] rounded-[8px] md:rounded-[6px] px-5 py-6 md:p-4 flex flex-col items-center text-center">
              <img
                src="/assets/icons/help_contact_badge.png"
                alt="Contact support"
                className="w-[34px] h-[34px] md:w-[28px] md:h-[28px] object-contain mb-3 md:mb-2.5"
              />
              <div className="text-[14px] md:text-[12px] font-medium md:font-semibold text-[#D6DBE8] leading-snug">
                Didn&apos;t find an answer to your question?
              </div>
              <button
                type="button"
                onClick={() => setSubView('ticket')}
                className="mt-1.5 text-[14px] md:text-[12px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer"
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
          {onStartInteractiveTutorial && (
            <div className="p-3.5 rounded-[8px] bg-[#202B42] border border-[#0095FF]/45 mb-1">
              <div className="text-[12.5px] font-bold text-white mb-1">
                Interactive Welcome Guide
              </div>
              <div className="text-[11px] text-[#C6CDE0] leading-relaxed mb-3">
                Take a guided 2-minute walkthrough: pick an asset, try a risk-free demo prediction, and explore the terminal.
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onStartInteractiveTutorial();
                }}
                className="w-full h-[36px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.985] transition-all text-[12px] font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>Start Interactive Tutorial</span>
                <ChevronRight className="w-3.5 h-3.5 stroke-[2.6]" />
              </button>
            </div>
          )}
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

      {onMobileNavSelect && (
        <MobileBottomNav
          activeSection="help"
          helpOpen
          onSelect={onMobileNavSelect}
        />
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
  onOpenMarket?: () => void;
  onOpenDeposit?: () => void;
  onOpenWithdrawal?: () => void;
  onOpenPayments?: () => void;
  onOpenTrades?: () => void;
  onOpenSettings?: () => void;
  onOpenLogout?: () => void;
  onOpenJoinUs?: () => void;
  onMobileNavSelect?: (key: MobileNavKey) => void;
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
  onOpenMarket,
  onOpenDeposit,
  onOpenWithdrawal,
  onOpenPayments,
  onOpenTrades,
  onOpenSettings,
  onOpenLogout,
  onOpenJoinUs,
  onMobileNavSelect,
  onExecuteSignal,
}) => {
  const { settings, t } = useSettings();
  const [subMode, setSubMode] = useState<MoreSubMode>('menu');
  const [showRatingInfo, setShowRatingInfo] = useState(false);
  const [showSignalsInfo, setShowSignalsInfo] = useState(false);
  const [inspectedTrader, setInspectedTrader] = useState<LeaderboardTrader | null>(null);
  const [placedSignalIds, setPlacedSignalIds] = useState<Record<string, boolean>>({});
  const [pendingConfirmSignal, setPendingConfirmSignal] = useState<AutoSignalItem | null>(null);
  const [installNotice, setInstallNotice] = useState<string | null>(null);
  const deferredInstallPromptRef = useRef<{
    prompt: () => Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
  } | null>(null);
  const installNoticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      deferredInstallPromptRef.current = e as unknown as {
        prompt: () => Promise<void>;
        userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
      };
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      if (installNoticeTimerRef.current !== null) {
        window.clearTimeout(installNoticeTimerRef.current);
      }
    };
  }, []);

  const handleInstallAppClick = async () => {
    const promptEvent = deferredInstallPromptRef.current;
    if (promptEvent) {
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {
        // Ignore cancelled prompt errors
      }
      deferredInstallPromptRef.current = null;
      return;
    }
    const isIos = /iPhone|iPad|iPod/i.test(navigator.userAgent);
    setInstallNotice(
      isIos
        ? 'Tap Share, then "Add to Home Screen" to install.'
        : 'Open your browser menu and select "Install app" or "Add to Home screen".'
    );
    if (installNoticeTimerRef.current !== null) {
      window.clearTimeout(installNoticeTimerRef.current);
    }
    installNoticeTimerRef.current = window.setTimeout(() => {
      setInstallNotice(null);
      installNoticeTimerRef.current = null;
    }, 3600);
  };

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

  const TWO_HOURS_MS = 7_200_000;
  const lbTickBucket = Math.floor(Math.max(0, utcNowMs - overrideCutoffMs) / TWO_HOURS_MS);
  const demoTraders = useMemo(
    () =>
      getDemoLeaderboardForCycle(effectiveCycleSeed, {
        utcNowMs: overrideCutoffMs + lbTickBucket * TWO_HOURS_MS,
        cycleStartMs: cycleInfo.cycleStartMs,
        cycleEndMs: cycleInfo.cycleEndMs,
        anchorMs: overrideCutoffMs,
      }),
    [effectiveCycleSeed, lbTickBucket, cycleInfo.cycleStartMs, cycleInfo.cycleEndMs, overrideCutoffMs]
  );

  const userLiveStats = useMemo(() => {
    const settled = liveCycleTrades.filter(
      (t) =>
        (t.accountMode ?? 'live') === 'live' &&
        (t.status === 'won' || t.status === 'lost') &&
        t.expiryTime >= userTradeCutoffMs &&
        t.expiryTime < cycleInfo.cycleEndMs
    );

    const profitTotal = settled.reduce(
      (sum, t) => ((t.profit ?? 0) > 0 ? sum + (t.profit ?? 0) : sum),
      0
    );
    const lossTotal = settled.reduce(
      (sum, t) => ((t.profit ?? 0) < 0 ? sum + Math.abs(t.profit ?? 0) : sum),
      0
    );
    const netProfit = settled.length > 0 ? Number((profitTotal - lossTotal).toFixed(2)) : 0;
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

  const liveInspectedTrader = useMemo(() => {
    if (!inspectedTrader) return null;
    if (inspectedTrader.isCurrentUser) {
      const meInList = rankedList.find((r) => r.isCurrentUser);
      return (
        meInList ?? {
          ...inspectedTrader,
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
        }
      );
    }
    return (
      rankedList.find(
        (r) => !r.isCurrentUser && r.name === inspectedTrader.name && r.country === inspectedTrader.country
      ) ?? inspectedTrader
    );
  }, [
    inspectedTrader,
    rankedList,
    userRank,
    userDisplayName,
    userDisplayCountry,
    userDisplayAvatar,
    userDisplayProfit,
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
    <div className="slide-panel-120fps mob-more-slide-fade fixed md:relative inset-0 md:inset-auto w-full md:w-[280px] h-full bg-[#1C1F2D] flex flex-col shrink-0 z-40 md:z-30 shadow-2xl md:shadow-none select-none">
      {/* MENU VIEW — Desktop shows Analytics/TOP/Signals; Mobile matches reference iPhone 12 Pro More page */}
      {subMode === 'menu' && (
        <>
          <div className="px-3.5 md:px-4 pt-[clamp(10px,1.8svh,15px)] md:pt-4 pb-[clamp(10px,1.8svh,14px)] md:pb-3 flex items-center justify-between shrink-0">
            <h2 className="text-[23px] md:text-[17px] font-bold text-white leading-tight">
              {t('moreTitle')}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close More panel"
              className="mob-press text-[#61636C] md:text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1 transition-colors"
            >
              <X className="w-[20px] h-[20px] md:w-4 md:h-4 stroke-[1.75]" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-3.5 md:px-4 pb-[clamp(12px,2svh,18px)] md:pb-4 flex flex-col">
            {/* Cards: Market (mobile only, blue badge 5), Analytics, TOP, Signals */}
            <div className="flex flex-col gap-[clamp(9px,1.5svh,12px)] md:gap-3">
              <button
                type="button"
                onClick={() => onOpenMarket?.()}
                className="mob-press flex md:hidden w-full h-[clamp(46px,7.2svh,54px)] px-3.5 rounded-[6px] bg-[#282A38] hover:bg-[#313445] transition-colors items-center justify-between cursor-pointer group"
              >
                <div className="flex items-center gap-3.5">
                  <img
                    src="/assets/icons/more/more_market.png"
                    alt="Market"
                    className="w-[22px] h-[22px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span className="text-[15.5px] font-bold text-white">{t('navMarket')}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-[#2B99FF] text-white text-[11px] font-bold flex items-center justify-center leading-none tabular-nums">
                    5
                  </span>
                  <ChevronRight className="w-[15px] h-[15px] text-[#C8CDD8] shrink-0" />
                </div>
              </button>

              {[
                {
                  id: 'analytics',
                  label: t('analyticsTitle'),
                  mobileIcon: '/assets/icons/more/more_analytics.png',
                  desktopIcon: '/assets/icons/more_analytics.png',
                },
                {
                  id: 'top',
                  label: t('topTitle'),
                  mobileIcon: '/assets/icons/more/more_top.png',
                  desktopIcon: '/assets/icons/more_top.png',
                },
                {
                  id: 'signals',
                  label: t('signalsTitle'),
                  mobileIcon: '/assets/icons/more/more_signals.png',
                  desktopIcon: '/assets/icons/more_signals.png',
                },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'analytics') onOpenAnalytics();
                    else if (item.id === 'top') setSubMode('leaderboard');
                    else if (item.id === 'signals') setSubMode('signals');
                  }}
                  className="mob-press w-full h-[clamp(46px,7.2svh,54px)] md:h-[56px] px-3.5 md:px-4 rounded-[6px] bg-[#282A38] md:bg-[#282D3E] hover:bg-[#313445] md:hover:bg-[#31384D] transition-colors flex items-center justify-between cursor-pointer group"
                >
                  <div className="flex items-center gap-3.5">
                    <img
                      src={item.mobileIcon}
                      alt={item.label}
                      className="w-[22px] h-[22px] md:hidden object-contain shrink-0"
                      draggable={false}
                    />
                    <img
                      src={item.desktopIcon}
                      alt={item.label}
                      className="hidden md:block w-[32px] h-[20px] object-contain shrink-0"
                      draggable={false}
                    />
                    <span className="text-[15.5px] md:text-[13.5px] font-bold text-white">
                      {item.label}
                    </span>
                  </div>
                  <ChevronRight className="w-[15px] h-[15px] md:w-4 md:h-4 text-[#C8CDD8] md:text-[#8E96B0] group-hover:text-white transition-colors shrink-0" />
                </button>
              ))}
            </div>

            {/* Mobile Extra Links + Settings/Logout + Install App / Join Us matching reference */}
            <div className="flex md:hidden flex-col mt-[clamp(6px,1.4svh,12px)]">
              {(
                [
                  [t('deposit'), onOpenDeposit],
                  [t('withdrawal'), onOpenWithdrawal],
                  [t('payments'), onOpenPayments],
                  [t('trades'), onOpenTrades],
                ] as const
              ).map(([label, handler]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => handler?.()}
                  className="mob-press w-full text-left px-3 py-[clamp(8px,1.5svh,12px)] text-[15.5px] font-normal text-white hover:bg-[#282A38]/55 rounded-[5px] transition-colors cursor-pointer"
                >
                  {label}
                </button>
              ))}

              <div className="border-t border-[#333642] mt-[clamp(6px,1.2svh,10px)] mb-[clamp(10px,1.8svh,15px)]" />

              <div className="flex items-center justify-between px-2.5 pb-[clamp(12px,2.1svh,18px)]">
                <button
                  type="button"
                  onClick={() => onOpenSettings?.()}
                  className="mob-press flex items-center gap-2.5 text-[#026FD3] hover:text-[#2B99FF] text-[15.5px] font-normal cursor-pointer transition-colors"
                >
                  <img
                    src="/assets/icons/more/more_settings.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[21px] h-[21px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span>{t('settingsTitle')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenLogout?.()}
                  className="mob-press flex items-center gap-2 text-[#DB4635] hover:text-[#EB5F4E] text-[15.5px] font-normal cursor-pointer transition-colors"
                >
                  <img
                    src="/assets/icons/more/more_logout.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[16px] h-[16px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span>{t('logout')}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={handleInstallAppClick}
                  className="mob-press-strong h-[clamp(38px,5.8svh,44px)] px-3 rounded-[5px] bg-[#162F4E] hover:bg-[#1C3B62] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <img
                    src="/assets/icons/more/more_android.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[19px] h-[19px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span className="text-[14px] font-bold text-white whitespace-nowrap">
                    Install App
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenJoinUs?.()}
                  className="mob-press-strong h-[clamp(38px,5.8svh,44px)] px-3 rounded-[5px] bg-[#162F4E] hover:bg-[#1C3B62] transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <img
                    src="/assets/icons/more/more_join_us.png"
                    alt=""
                    aria-hidden="true"
                    className="w-[19px] h-[19px] object-contain shrink-0"
                    draggable={false}
                  />
                  <span className="text-[14px] font-bold text-white whitespace-nowrap">
                    Join Us
                  </span>
                </button>
              </div>

              {installNotice && (
                <div className="mob-fade-pop mt-3 px-3 py-2 rounded-[6px] bg-[#282A38] border border-[#333642] text-[12px] text-[#D8DFEE] text-center">
                  {installNotice}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* TOP -> LEADER BOARD OF THE DAY */}
      {subMode === 'leaderboard' && (
        <>
          <div
            key="lb-view"
            className="mob-more-slide-fade flex flex-col flex-1 min-h-0 overflow-hidden"
          >
          {/* Header matching Screenshot 1 on mobile & compact 280px panel on desktop */}
          <div className="px-3.5 pt-3 pb-2.5 md:pt-3 md:pb-2 flex items-start justify-between shrink-0">
            <div className="flex items-start gap-2.5 md:gap-2">
              <button
                type="button"
                onClick={() => {
                  setInspectedTrader(null);
                  setShowRatingInfo(false);
                  setSubMode('menu');
                }}
                aria-label="Back to More"
                className="mob-press mt-0.5 md:mt-1 w-[26px] h-[26px] md:w-auto md:h-auto rounded-full bg-[#2A2E3E] md:bg-transparent hover:bg-[#34394D] md:hover:bg-transparent text-[#D7DCE8] md:text-[#8E96B0] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <ChevronLeft className="w-[16px] h-[16px] md:w-[15px] md:h-[15px] stroke-[2.2]" />
              </button>
              <div>
                <h2 className="text-[21px] md:text-[17px] font-bold text-white leading-[1.12] md:leading-[1.15]">
                  {t('leaderboardTitle')}
                </h2>
                <div className="text-[13px] md:text-[10.5px] font-semibold md:font-medium text-[#6F768C] md:text-[#7D859F] leading-tight mt-1 md:mt-0.5">
                  {t('ofTheDay')}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Leader Board"
              className="mob-press text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1 md:p-0 md:mr-0 mt-0.5 md:mt-1 transition-colors"
            >
              <X className="w-[20px] h-[20px] md:w-[14px] md:h-[14px] stroke-[1.8]" />
            </button>
          </div>

          {/* Current User Summary Card + How does this rating work? */}
          <div className="px-3.5 pb-2.5 md:pb-2 shrink-0">
            <div
              onMouseEnter={() => {
                const meInList = rankedList.find((r) => r.isCurrentUser);
                setInspectedTrader(
                  meInList ?? {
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
              onMouseLeave={() => setInspectedTrader(null)}
              className="rounded-[6px] bg-[#262936] md:bg-[#282A38] hover:bg-[#2E3141] px-3.5 md:px-3 py-2.5 cursor-pointer transition-colors"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 md:pb-2 border-b border-[#383C4C] md:border-[#3D404E] relative">
                <div className="flex items-center gap-2.5 md:gap-2 min-w-0">
                  <img
                    src={getLeaderboardFlagIcon(userDisplayCountry)}
                    alt={userDisplayCountry}
                    className="w-[22px] h-[22px] md:w-[16px] md:h-[16px] rounded-full object-cover shrink-0"
                  />
                  <span className="text-[15.5px] md:text-[12px] font-normal md:font-semibold text-[#F2F4F8] md:text-[#EBEEF5] truncate md:whitespace-normal md:break-words leading-tight">
                    {userDisplayName}
                  </span>
                </div>
                <span
                  className={`font-['Roboto',sans-serif] text-[15.5px] md:text-[12px] font-bold tabular-nums tracking-[0.01em] whitespace-nowrap shrink-0 ${
                    userDisplayProfit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                  }`}
                >
                  {fmtMoney(userDisplayProfit)}
                </span>
              </div>
              <div className="pt-2.5 md:pt-2 flex items-center justify-start text-[13px] md:text-[10.5px]">
                <div>
                  <span className="text-[#8D94A8] md:text-[#8E96B0] font-semibold md:font-medium">
                    Your position:
                  </span>
                  <span className="font-['Roboto',sans-serif] font-bold text-white tabular-nums ml-2 md:ml-1.5">
                    {formatLeaderboardPosition(userRank)}
                  </span>
                </div>
              </div>
            </div>

            {/* How does this rating work? */}
            <button
              type="button"
              onClick={() => setShowRatingInfo((v) => !v)}
              className="mob-press mt-2.5 md:mt-2 w-full h-[clamp(42px,6.4svh,48px)] md:h-[36px] rounded-[6px] md:rounded-[5px] bg-[#182740] md:bg-[#19273E] hover:bg-[#1E3150] flex items-center justify-center gap-2.5 md:gap-2 transition-colors cursor-pointer"
            >
              <img
                src="/assets/icons/more/lb_gift_box.png"
                alt="Rating Info"
                className="w-[22px] h-[20px] md:w-[16px] md:h-[15px] object-contain"
              />
              <span className="text-[13.5px] md:text-[11px] font-bold text-[#0095FF]">
                How does this rating work?
              </span>
            </button>

            {/* Desktop inline info box */}
            {showRatingInfo && (
              <div className="hidden md:block mt-2 p-2.5 rounded-[5px] bg-[#19273E] text-[10px] text-[#B6BED4] leading-relaxed">
                Leaderboard ranks top 20 daily traders by Live Balance net profit only and
                refreshes automatically every morning at 06:00 AM. Losses subtract from your daily
                profit, and Demo Account trades never count.
              </div>
            )}
          </div>

          {/* Leaderboard Top 20 Rows — 8 full rows + #9 peeking above bottom nav matching IMG_0530 */}
          <div
            onMouseLeave={() => setInspectedTrader(null)}
            className="flex-1 min-h-0 overflow-y-auto dark-scroll px-3.5 md:px-3 md:pr-1.5 pb-1 md:pb-3"
          >
            {rankedList.map((tr) => {
              const isHighlighted = liveInspectedTrader?.name === tr.name || tr.isCurrentUser;
              return (
                <div
                  key={tr.isCurrentUser ? '__current_user__' : `${tr.name}-${tr.country}`}
                  onMouseEnter={() => setInspectedTrader(tr)}
                  onMouseLeave={() => setInspectedTrader(null)}
                  className={`w-full h-[clamp(41px,6.4svh,49px)] min-h-[41px] md:h-auto md:min-h-0 md:py-1.5 px-1 md:px-1.5 md:rounded-[5px] border-b border-[#2A2E3D] md:border-[#262938] flex items-center justify-between gap-2 md:gap-1.5 text-left transition-colors md:cursor-pointer ${
                    isHighlighted
                      ? 'bg-[#262936] md:bg-[#2B3040] md:border-b-transparent'
                      : 'bg-[#1C1F2D] md:hover:bg-[#2B3040]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 md:gap-1.5 min-w-0 flex-1">
                    {/* Rank Medal / Number */}
                    <div className="w-[22px] md:w-[16px] flex items-center justify-center shrink-0">
                      {tr.rank === 1 ? (
                        <img
                          src="/assets/icons/more/lb_medal_1.png"
                          alt="#1"
                          className="w-[20px] h-[20px] md:w-[16px] md:h-[16px] object-contain"
                        />
                      ) : tr.rank === 2 ? (
                        <img
                          src="/assets/icons/more/lb_medal_2.png"
                          alt="#2"
                          className="w-[20px] h-[20px] md:w-[15px] md:h-[15px] object-contain"
                        />
                      ) : tr.rank === 3 ? (
                        <img
                          src="/assets/icons/more/lb_medal_3.png"
                          alt="#3"
                          className="w-[20px] h-[20px] md:w-[15px] md:h-[16px] object-contain"
                        />
                      ) : (
                        <span className="font-['Roboto',sans-serif] text-[13.5px] md:text-[10.5px] font-medium md:font-semibold text-[#7A8197] md:text-[#7D859F] tabular-nums">
                          {tr.rank}
                        </span>
                      )}
                    </div>

                    {/* Overlapping Country Flag + Avatar */}
                    <div className="flex items-center shrink-0 -space-x-2 md:-space-x-1.5">
                      <img
                        src={tr.flagIcon}
                        alt={tr.country}
                        className="w-[20px] h-[20px] md:w-[15px] md:h-[15px] rounded-full object-cover border border-[#1C1F2D] z-10"
                      />
                      <img
                        src={tr.avatarIcon}
                        alt={tr.name}
                        className="w-[21px] h-[21px] md:w-[17px] md:h-[17px] rounded-full object-cover border border-[#1C1F2D]"
                      />
                    </div>

                    <span
                      className={`text-[13.5px] md:text-[10.5px] font-medium leading-[1.2] truncate md:whitespace-normal md:break-words min-w-0 ${
                        tr.isCurrentUser ? 'text-[#3DB1FF]' : 'text-[#F0F2F7] md:text-[#EBEEF5]'
                      }`}
                    >
                      {tr.name}
                    </span>
                  </div>

                  <span
                    className={`font-['Roboto',sans-serif] text-[13.5px] md:text-[11.5px] font-bold tabular-nums tracking-[0.01em] whitespace-nowrap shrink-0 ${
                      tr.profit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                    }`}
                  >
                    {tr.profitDisplay ?? fmtMoney(tr.profit)}
                  </span>
                </div>
              );
            })}
          </div>
          </div>

          {/* Mobile Full-Screen "Top / How does it work?" Overlay matching Screenshot 2 */}
          {showRatingInfo && (
            <div className="md:hidden fixed inset-0 z-[70] bg-[#2C303F] mob-more-slide-fade flex flex-col px-4 pt-5 pb-6 overflow-y-auto select-none">
              <button
                type="button"
                onClick={() => setShowRatingInfo(false)}
                aria-label="Close rating info"
                className="mob-press absolute top-4 right-4 p-1 text-[#8E96AB] hover:text-white cursor-pointer transition-colors"
              >
                <X className="w-[22px] h-[22px] stroke-[1.9]" />
              </button>

              <div className="flex items-center gap-4 pr-8">
                <div className="w-[56px] h-[56px] rounded-[10px] bg-[#3E4354] flex items-center justify-center shrink-0">
                  <img
                    src="/assets/icons/more/lb_gift_box.png"
                    alt="Top"
                    className="w-[34px] h-[32px] object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <div className="text-[14.5px] font-medium text-[#8B92A6] leading-tight">
                    Top
                  </div>
                  <h2 className="text-[24px] font-bold text-white leading-[1.15] mt-1">
                    How does it work?
                  </h2>
                </div>
              </div>

              <div className="mt-5 rounded-[10px] border border-dashed border-[#494F64] px-4 py-4">
                <p className="text-[14.5px] text-[#9EA6BA] leading-[1.45]">
                  All traders on our platform participate in this rating. Main features of the rating:
                </p>
                <ul className="mt-4 space-y-3.5 text-[14.5px] text-[#E6E9F2] leading-[1.4]">
                  <li className="flex items-start gap-3">
                    <span className="w-[6px] h-[6px] rounded-full bg-[#0088F0] shrink-0 mt-[8px]" />
                    <span>Calculated every day, from 00:00 UTC to 23:59 UTC</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-[6px] h-[6px] rounded-full bg-[#0088F0] shrink-0 mt-[8px]" />
                    <span>Participants can only be those who trade in live mode</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-[6px] h-[6px] rounded-full bg-[#0088F0] shrink-0 mt-[8px]" />
                    <span>Your position depends on the amount of earned money</span>
                  </li>
                </ul>
              </div>

              <div className="mt-6">
                <h3 className="text-[16px] font-bold text-white">
                  My rating in the Leader Board
                </h3>

                <div className="mt-6 h-[18px] w-full rounded-full bg-[#44495A] overflow-hidden">
                  {userDisplayProfit > 0 && (
                    <div
                      className="h-full rounded-full bg-[#0FAF59] transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            4,
                            (userDisplayProfit /
                              Math.max(30000, rankedList[0]?.profit || 30000)) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={getLeaderboardFlagIcon(userDisplayCountry)}
                      alt={userDisplayCountry}
                      className="w-[18px] h-[18px] rounded-full object-cover shrink-0"
                    />
                    <span className="text-[14px] text-[#DCE0EC] tabular-nums truncate">
                      {accountId}
                    </span>
                  </div>
                  <div className="text-[13.5px] whitespace-nowrap shrink-0 tabular-nums">
                    <span className="text-[#8B92A6]">Your position:</span>
                    <span className="text-[#DCE0EC] font-medium ml-1">
                      {formatLeaderboardPosition(userRank)}
                    </span>
                    <span className="mx-1.5 text-[#8B92A6]">•</span>
                    <span className="text-[#DCE0EC] font-medium">
                      {fmtMoney(userDisplayProfit)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Floating Trader Detail Popover — Desktop (PC) Hover Only, Auto-Hides on Mouse Leave */}
          {liveInspectedTrader && (
            <div className="hidden md:block pointer-events-none absolute left-[calc(100%+12px)] top-[165px] w-[272px] bg-[#282D3E] border border-[#363D54] rounded-[8px] p-4 shadow-2xl z-50">
              <div className="flex items-center gap-3 pb-3.5 border-b border-[#343B50]">
                <img
                  src={liveInspectedTrader.avatarIcon}
                  alt={liveInspectedTrader.name}
                  className="w-[38px] h-[38px] rounded-full object-cover border border-[#444C66] shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[11px] text-[#8E96B0]">{liveInspectedTrader.country}</div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="text-[14px] font-extrabold text-white truncate">
                      {liveInspectedTrader.name}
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
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {liveInspectedTrader.tradesCount}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Trades count</div>
                </div>
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {liveInspectedTrader.profitableTrades}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Profitable trades</div>
                </div>
                <div>
                  <div
                    className={`font-['Roboto',sans-serif] text-[14.5px] font-bold tabular-nums ${
                      liveInspectedTrader.profit < 0 ? 'text-[#EC5543]' : 'text-[#0FAF59]'
                    }`}
                  >
                    {liveInspectedTrader.profitDisplay ?? fmtMoney(liveInspectedTrader.profit)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Trades profit</div>
                </div>
                <div>
                  <div
                    className={`font-['Roboto',sans-serif] text-[14.5px] font-bold tabular-nums ${
                      liveInspectedTrader.avgProfit < 0 ? 'text-[#EC5543]' : 'text-white'
                    }`}
                  >
                    {fmtMoney(liveInspectedTrader.avgProfit)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Average profit</div>
                </div>
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {fmtMoney(liveInspectedTrader.minTrade)}
                  </div>
                  <div className="text-[11px] text-[#7D859F] mt-0.5">Min trade amount</div>
                </div>
                <div>
                  <div className="font-['Roboto',sans-serif] text-[14.5px] font-bold text-white tabular-nums">
                    {fmtMoney(liveInspectedTrader.maxTrade)}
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
          <div className="px-3.5 md:px-4 pt-[clamp(10px,1.7svh,14px)] md:pt-3.5 pb-[clamp(8px,1.3svh,12px)] md:pb-2.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setSubMode('menu')}
                aria-label="Back to More"
                className="text-[#D7DCE8] md:text-[#8E96B0] hover:text-white cursor-pointer p-0.5 md:p-0"
              >
                <ArrowLeft className="w-[18px] h-[18px] md:w-4 md:h-4" />
              </button>
              <h2 className="text-[20px] md:text-[16px] font-bold text-white leading-tight">Trading Signals</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Trading Signals"
              className="text-[#7D859F] hover:text-white cursor-pointer p-1 -mr-1 md:p-0 md:mr-0"
            >
              <X className="w-[20px] h-[20px] md:w-4 md:h-4 stroke-[1.8]" />
            </button>
          </div>

          {/* ABOUT SIGNALS + CURRENT SIGNALS */}
          <div className="px-3.5 pb-[clamp(8px,1.3svh,11px)] md:pb-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowSignalsInfo((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 md:py-1.5 rounded-full bg-[#1B253B] border border-[#253555] hover:bg-[#22304D] text-[10.5px] md:text-[10px] font-bold tracking-[0.04em] text-[#0095FF] cursor-pointer"
            >
              <Info className="w-4 h-4 md:w-3.5 md:h-3.5" />
              <span>ABOUT SIGNALS</span>
            </button>

            {showSignalsInfo && (
              <div className="mt-2 p-2.5 rounded-[5px] bg-[#182033] border border-[#2A3B5C] text-[10.5px] text-[#B6BED4] leading-relaxed">
                Auto signals run strictly on 5-minute intervals across randomized pairs. When a 5m
                signal starts, the live market trends in the predicted direction while preserving
                realistic candle volatility.
              </div>
            )}

            <div className="flex items-center gap-1.5 mt-[clamp(10px,1.8svh,14px)] md:mt-3">
              <span className="w-[6px] h-[6px] rounded-full bg-[#0FAF59] animate-pulse" />
              <span className="text-[11px] md:text-[10.5px] font-bold text-white md:text-[#0FAF59] tracking-[0.04em]">
                CURRENT SIGNALS
              </span>
            </div>
          </div>

          {/* 5-Minute Signal Cards — 3 full cards + partial 4th card peeking above bottom nav on mobile (IMG_0531) */}
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll px-3.5 pb-2 md:pb-4 flex flex-col gap-[clamp(9px,1.6svh,13px)] md:gap-2.5">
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
                  className="bg-[#252A3C] border border-[#2F364C] rounded-[6px] p-[clamp(11px,1.8svh,14px)] md:p-3 flex flex-col gap-[clamp(8px,1.4svh,11px)] md:gap-2 shrink-0"
                >
                  {/* Pair + Scheduled Time */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={sig.pair.icon}
                        alt={sig.pair.symbol}
                        className="w-[22px] h-[22px] md:w-[18px] md:h-[18px] rounded-full object-contain shrink-0"
                      />
                      <span className="text-[14.5px] md:text-[12.5px] font-bold text-white truncate">
                        {sig.pair.symbol}
                      </span>
                    </div>
                    <span className="text-[13.5px] md:text-[11.5px] font-bold md:font-bold text-[#0095FF] tabular-nums shrink-0">
                      {formatTzHm(sig.startTimeMs, settings.timezoneOffsetMin)}
                    </span>
                  </div>

                  {/* Mobile Single-Row Metadata matching IMG_0531 */}
                  <div className="flex md:hidden items-center justify-between gap-2 text-[12px] min-w-0">
                    <div className="flex items-center gap-1 min-w-0 whitespace-nowrap">
                      <span className="text-[#8E96B0]">{t('investment')}</span>
                      <span className="font-bold text-white tabular-nums">
                        {sig.investment} {currencySymbol}
                      </span>
                      <span
                        className={`w-[15px] h-[15px] rounded-full inline-flex items-center justify-center shrink-0 ${
                          sig.direction === 'buy'
                            ? 'bg-[#0FAF59]/20 text-[#0FAF59]'
                            : 'bg-[#FF4D4F]/20 text-[#FF4D4F]'
                        }`}
                      >
                        {sig.direction === 'buy' ? (
                          <ArrowUp className="w-[10px] h-[10px] stroke-[2.75]" />
                        ) : (
                          <ArrowDown className="w-[10px] h-[10px] stroke-[2.75]" />
                        )}
                      </span>
                    </div>
                    <div className="whitespace-nowrap shrink-0">
                      <span className="text-[#8E96B0]">{t('payout')} </span>
                      <span className="font-bold text-white tabular-nums">
                        {payoutAmt} {currencySymbol}
                      </span>
                    </div>
                    <div className="whitespace-nowrap shrink-0">
                      <span className="text-[#8E96B0]">Deal time </span>
                      <span className="font-bold text-white">5m</span>
                    </div>
                  </div>

                  {/* Desktop Investment + Direction Arrow + Payout */}
                  <div className="hidden md:flex items-center justify-between text-[11px]">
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

                  {/* Desktop Deal time: 5m + Live Status */}
                  <div className="hidden md:flex items-center justify-between text-[11px]">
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
                    className={`mt-0.5 h-[clamp(36px,5.6svh,42px)] md:h-[33px] w-full rounded-[5px] text-[13.5px] md:text-[12px] font-bold transition-colors cursor-pointer ${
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

      {onMobileNavSelect && (
        <MobileBottomNav
          activeSection="more"
          onSelect={onMobileNavSelect}
        />
      )}
    </div>
  );
};
