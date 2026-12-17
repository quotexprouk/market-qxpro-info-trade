import { AssetPair } from '../types/trading';
import { getLeaderboardFlagIcon } from './countryFlags';
import type { PublicLeaderboardOverride } from '../firebase';

export interface LeaderboardTrader {
  rank: number;
  name: string;
  country: string;
  flagIcon: string;
  avatarIcon: string;
  profit: number;
  profitDisplay?: string;
  tradesCount: number;
  profitableTrades: number;
  avgProfit: number;
  minTrade: number;
  maxTrade: number;
  isCurrentUser?: boolean;
  isVipPinned?: boolean;
}

export interface AutoSignalItem {
  id: string;
  pair: AssetPair;
  direction: 'buy' | 'sell';
  startTimeMs: number;
  endTimeMs: number;
  durationSec: number; // Always 300 (5m)
  investment: number;
}

interface PoolTraderSeed {
  name: string;
  country: string;
  avatarIcon: string;
}

const TRADER_POOL: PoolTraderSeed[] = [
  { name: 'Canga A LENDA', country: 'Brazil', avatarIcon: '/assets/icons/more/lb_zoro_avatar.png' },
  { name: 'DZ Zangana', country: 'Iraq', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#85239715', country: 'India', avatarIcon: '/assets/icons/more/lb_tg_avatar.png' },
  { name: 'ROHIT TRADIN...', country: 'India', avatarIcon: '/assets/icons/more/lb_zoro_avatar.png' },
  { name: 'MIRACLE', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#83582499', country: 'Iraq', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '87708899', country: 'Pakistan', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'CristianBLW', country: 'Guatemala', avatarIcon: '/assets/icons/more/lb_zoro_avatar.png' },
  { name: 'SKR', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '@Qxmstr247 - Vi...', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_tg_avatar.png' },
  { name: 'J singh vip', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Bermankkkkk', country: 'Brazil', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Niru daa', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'C H I T T I', country: 'India', avatarIcon: '/assets/icons/more/lb_tg_avatar.png' },
  { name: '#33749140', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'AlveeFX Vip Qader', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Trade With Hassn...', country: 'Pakistan', avatarIcon: '/assets/icons/more/lb_tg_avatar.png' },
  { name: 'ZORO TRADER', country: 'India', avatarIcon: '/assets/icons/more/lb_zoro_avatar.png' },
  { name: 'AC_Trader', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_tg_avatar.png' },
  { name: 'TBM ONYX BOT', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'The Alpha Trader', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#96997262', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Tradernaaz', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'TR Rajon6', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Rider Trader', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'RUPESH MAHAD...', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'TOP1 FX Pro', country: 'Indonesia', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Z D T', country: 'Malaysia', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'CandleSniper_BD', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#87468904', country: 'Brazil', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'ApexScalper', country: 'UK', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'NovaFX_Official', country: 'USA', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Sabbir_FX', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Arjun_Pro', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Lucas_BR', country: 'Brazil', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#74129043', country: 'Turkey', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#61904412', country: 'UAE', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Riyad_Trade', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_tg_avatar.png' },
  { name: 'Karim_VIP', country: 'Pakistan', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Imran_88', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Tarek_BD', country: 'Bangladesh', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Kiran_FX', country: 'India', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Minh_Vietnam', country: 'Vietnam', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Chidi_Trades', country: 'Nigeria', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Demir_FX', country: 'Turkey', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: '#55830129', country: 'Indonesia', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Mateus_BR', country: 'Brazil', avatarIcon: '/assets/icons/more/lb_user_default.png' },
  { name: 'Zayed_Dubai', country: 'UAE', avatarIcon: '/assets/icons/more/lb_user_default.png' },
];

const REFERENCE_PROFITS = [
  36800.0,
  34200.0,
  31950.0,
  30410.0,
  23104.64,
  21515.01,
  19050.0,
  17960.0,
  17838.99,
  14445.55,
  13780.0,
  12750.0,
  11556.71,
  10380.0,
  8267.49,
  8139.16,
  8010.0,
  7645.2,
  7120.85,
  6540.0,
];

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 24-hour Daily Leaderboard Cycle aligned strictly to 06:00 AM -> 06:00 AM in the user's timezone
 * (defaulting to UTC+06:00 Bangladesh time).
 */
export function getDailyLeaderboardCycle(utcNowMs: number, timezoneOffsetMin = 360) {
  const SIX_HOURS_MS = 6 * 3600_000;
  const DAY_MS = 86_400_000;
  const localMs = utcNowMs + timezoneOffsetMin * 60_000;
  const shifted = localMs - SIX_HOURS_MS;
  const cycleIndex = Math.floor(shifted / DAY_MS);
  const cycleStartMs = cycleIndex * DAY_MS + SIX_HOURS_MS - timezoneOffsetMin * 60_000;
  const cycleEndMs = cycleStartMs + DAY_MS;
  const remainingMs = Math.max(0, cycleEndMs - utcNowMs);

  return { cycleIndex, cycleStartMs, cycleEndMs, remainingMs };
}

export function getDemoLeaderboardForCycle(cycleIndex: number): LeaderboardTrader[] {
  const rng = mulberry32(cycleIndex * 7919 + 131);

  // Fisher-Yates shuffle a copy of TRADER_POOL deterministically for this 6:00 AM daily cycle
  const shuffled = [...TRADER_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const picked = shuffled.slice(0, 20);
  const generatedProfits = REFERENCE_PROFITS.map((base, idx) => {
    const factor = 0.85 + rng() * 0.3;
    const raw = base * factor;
    if (idx < 4 && rng() > 0.2) {
      return Number((30200 + (4 - idx) * 1400 + rng() * 1200).toFixed(2));
    }
    return Number(raw.toFixed(2));
  }).sort((a, b) => b - a);

  return picked.map((seed, idx) => {
    const profit = generatedProfits[idx] ?? 6200;
    const plusCap = profit >= 30000;
    const tradesCount = 28 + Math.floor(rng() * 56);
    const profitableTrades = Math.min(
      tradesCount,
      Math.max(12, Math.round(tradesCount * (0.56 + rng() * 0.2)))
    );
    const avgProfit = Number((profit / Math.max(1, profitableTrades)).toFixed(2));

    return {
      rank: idx + 1,
      name: seed.name,
      country: seed.country,
      flagIcon: getLeaderboardFlagIcon(seed.country),
      avatarIcon: seed.avatarIcon,
      profit,
      profitDisplay: plusCap ? '$30,000.00+' : undefined,
      tradesCount,
      profitableTrades,
      avgProfit,
      minTrade: 10 + Math.floor(rng() * 4) * 5,
      maxTrade: Math.min(3000, 450 + Math.floor(rng() * 12) * 200),
    };
  });
}

export interface MergeLeaderboardParams {
  demoTraders: LeaderboardTrader[];
  vipOverrides: PublicLeaderboardOverride[];
  currentAuthUid: string | null;
  cycleIndex?: number;
  cycleStartMs?: number;
  currentUser: {
    accountId: string;
    name: string;
    country: string;
    avatarUrl?: string | null;
    netProfit: number;
    tradesCount: number;
    profitableTrades: number;
    avgProfit: number;
    minTrade: number;
    maxTrade: number;
  };
}

function computeOutOfTop20Rank(
  netProfit: number,
  top20CutoffProfit: number,
  cycleIndex: number
): number {
  const cutoff = Math.max(1000, top20CutoffProfit);
  const cycleJitter = (Math.abs(cycleIndex) * 73 + 19) % 180;

  if (netProfit >= 1000) {
    const t = Math.min(1, Math.max(0, (cutoff - netProfit) / Math.max(1, cutoff - 1000)));
    return Math.max(21, Math.round(21 + t * (2080 + cycleJitter)));
  }
  if (netProfit >= 300) {
    const t = (1000 - netProfit) / 700;
    return Math.round(2101 + cycleJitter + t * 1080);
  }
  if (netProfit >= 0) {
    const t = (300 - netProfit) / 300;
    return Math.round(3181 + cycleJitter + t * 1080);
  }
  if (netProfit >= -500) {
    const t = Math.abs(netProfit) / 500;
    return Math.round(4261 + cycleJitter + t * 1420);
  }
  const extraLoss = Math.abs(netProfit) - 500;
  return Math.min(
    18500,
    Math.round(5681 + cycleJitter + Math.sqrt(extraLoss) * 95 + extraLoss * 0.4)
  );
}

export function mergeLeaderboardWithVipOverrides({
  demoTraders,
  vipOverrides,
  currentAuthUid,
  cycleIndex = 0,
  cycleStartMs,
  currentUser,
}: MergeLeaderboardParams): {
  rankedList: LeaderboardTrader[];
  userRank: number | null;
  userDisplayProfit: number;
  userDisplayCountry: string;
  userDisplayName: string;
  userDisplayAvatar: string;
} {
  const slots: Array<LeaderboardTrader | null> = Array.from({ length: 20 }, () => null);
  const autoCandidates: LeaderboardTrader[] = [...demoTraders];

  // Exclude global refresh signal markers and expire any Admin / VIP leaderboard overrides saved before the active cutoff
  const nonMarkerOverrides = vipOverrides.filter(
    (ov) => ov.accountUid !== '__GLOBAL_REFRESH__'
  );
  const activeOverrides =
    cycleStartMs !== undefined
      ? nonMarkerOverrides.filter(
          (ov) => typeof ov.updatedAtMs === 'number' && ov.updatedAtMs >= cycleStartMs
        )
      : nonMarkerOverrides;

  const isOverrideMine = (ov: PublicLeaderboardOverride) =>
    Boolean(currentAuthUid && ov.ownerUid === currentAuthUid) ||
    ov.id === '__local_vip__';

  const myOverride = activeOverrides.find(isOverrideMine);

  // Sort overrides so newest update gets priority if two claim the same fixed slot
  const sortedOverrides = [...activeOverrides].sort(
    (a, b) => (b.updatedAtMs ?? 0) - (a.updatedAtMs ?? 0)
  );

  for (const ov of sortedOverrides) {
    const isMe = isOverrideMine(ov);
    const hasLiveTrades = isMe && currentUser.tradesCount > 0;
    const tradesCount = hasLiveTrades ? currentUser.tradesCount : 42;
    const profitableTrades = hasLiveTrades
      ? currentUser.profitableTrades
      : ov.netProfit < 0
      ? 12
      : 29;
    const avgProfit = hasLiveTrades
      ? currentUser.avgProfit
      : Number((ov.netProfit / Math.max(1, profitableTrades)).toFixed(2));

    const trader: LeaderboardTrader = {
      rank: 0,
      name: ov.displayName,
      country: ov.country,
      flagIcon: getLeaderboardFlagIcon(ov.country),
      avatarIcon: ov.avatarUrl || '/assets/icons/more/lb_user_default.png',
      profit: ov.netProfit,
      profitDisplay: undefined,
      tradesCount,
      profitableTrades,
      avgProfit,
      minTrade: isMe && currentUser.minTrade > 0 ? currentUser.minTrade : 25,
      maxTrade: isMe && currentUser.maxTrade > 0 ? currentUser.maxTrade : 1500,
      isCurrentUser: isMe,
      isVipPinned: true,
    };

    if (ov.position >= 1 && ov.position <= 20 && slots[ov.position - 1] === null) {
      slots[ov.position - 1] = trader;
    } else {
      autoCandidates.push(trader);
    }
  }

  // Add current user's live trading stats whenever they have settled trades in this 06:00 AM cycle (and no VIP override)
  if (!myOverride && currentUser.tradesCount > 0) {
    autoCandidates.push({
      rank: 0,
      name: currentUser.name,
      country: currentUser.country || 'Bangladesh',
      flagIcon: getLeaderboardFlagIcon(currentUser.country || 'Bangladesh'),
      avatarIcon: currentUser.avatarUrl || '/assets/icons/more/lb_user_default.png',
      profit: currentUser.netProfit,
      tradesCount: currentUser.tradesCount,
      profitableTrades: currentUser.profitableTrades,
      avgProfit: currentUser.avgProfit,
      minTrade: currentUser.minTrade,
      maxTrade: currentUser.maxTrade,
      isCurrentUser: true,
    });
  }

  // Sort remaining candidates by profit descending (with VIP auto overrides prioritized on ties)
  autoCandidates.sort((a, b) => {
    if (b.profit !== a.profit) return b.profit - a.profit;
    return (b.isVipPinned ? 1 : 0) - (a.isVipPinned ? 1 : 0);
  });

  let candIdx = 0;
  const rankedList: LeaderboardTrader[] = slots.map((fixed, i) => {
    if (fixed) {
      return { ...fixed, rank: i + 1 };
    }
    const next = autoCandidates[candIdx++] ?? demoTraders[i % demoTraders.length];
    return { ...next, rank: i + 1 };
  });

  const foundMe = rankedList.find((r) => r.isCurrentUser);
  const userDisplayProfit = myOverride ? myOverride.netProfit : currentUser.netProfit;
  const top20CutoffProfit = rankedList[rankedList.length - 1]?.profit ?? 6200;

  let userRank: number | null = null;
  if (foundMe) {
    userRank = foundMe.rank;
  } else if (myOverride || currentUser.tradesCount > 0) {
    userRank = computeOutOfTop20Rank(userDisplayProfit, top20CutoffProfit, cycleIndex);
  }

  return {
    rankedList,
    userRank,
    userDisplayProfit,
    userDisplayCountry: myOverride ? myOverride.country : currentUser.country || 'Bangladesh',
    userDisplayName: myOverride ? myOverride.displayName : currentUser.name,
    userDisplayAvatar:
      (myOverride?.avatarUrl || currentUser.avatarUrl) || '/assets/icons/more/lb_user_default.png',
  };
}

/**
 * Auto 5-minute Trading Signals generator.
 * Produces 6 staggered 5-minute signals (currently active + upcoming) across random pairs.
 * Each signal spans strictly 5 minutes (300 seconds) from startTimeMs -> endTimeMs.
 */
export function getAutoSignalsAtTime(
  utcNowMs: number,
  allPairs: AssetPair[]
): AutoSignalItem[] {
  if (allPairs.length === 0) return [];
  const FIVE_MIN_MS = 300_000;
  const ONE_MIN_MS = 60_000;

  // Base 1-minute grid aligned so signals rotate cleanly every 1-2 minutes while each signal lasts 5m
  const baseMinSlot = Math.floor(utcNowMs / ONE_MIN_MS);
  const windowAnchor = Math.floor(baseMinSlot / 2) * 2; // Refresh stagger every 2 mins

  const signals: AutoSignalItem[] = [];
  const usedPairIds = new Set<string>();

  for (let i = 0; i < 6; i++) {
    const slotSeed = windowAnchor + i * 37;
    const rng = mulberry32(slotSeed * 104729 + 13);

    // Pick a distinct pair
    let pair = allPairs[Math.floor(rng() * allPairs.length)];
    let guard = 0;
    while (usedPairIds.has(pair.id) && guard < allPairs.length) {
      pair = allPairs[(allPairs.indexOf(pair) + 1) % allPairs.length];
      guard++;
    }
    usedPairIds.add(pair.id);

    // Offset start times so first 2-3 are active right now (started 0-2m ago) and next 3-4 are starting within 1-3 mins (shown in advance!)
    const startOffsetMin = i < 2 ? -i : i - 1;
    const startTimeMs = (windowAnchor + startOffsetMin) * ONE_MIN_MS;
    const endTimeMs = startTimeMs + FIVE_MIN_MS;
    const direction: 'buy' | 'sell' = rng() < 0.5 ? 'buy' : 'sell';

    signals.push({
      id: `sig-${pair.id}-${startTimeMs}`,
      pair,
      direction,
      startTimeMs,
      endTimeMs,
      durationSec: 300,
      investment: 50,
    });
  }

  return signals.sort((a, b) => a.startTimeMs - b.startTimeMs);
}
