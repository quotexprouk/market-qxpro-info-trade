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

export const LEADERBOARD_SIZE = 20;

const PEAK_PROFITS: number[] = [
  36800.0,
  34600.0,
  32400.0,
  30500.0,
  26400.0,
  23800.0,
  21500.0,
  19600.0,
  18200.0,
  16500.0,
  15100.0,
  13900.0,
  12750.0,
  11600.0,
  10450.0,
  9400.0,
  8650.0,
  8010.0,
  7420.0,
  6890.0,
  6240.0,
  5680.0,
  5120.0,
  4590.0,
  4080.0,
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

export interface DemoLeaderboardTimeOptions {
  utcNowMs?: number;
  cycleStartMs?: number;
  cycleEndMs?: number;
  anchorMs?: number;
}

/**
 * Generates 25 (20+) deterministic daily top traders whose profits start small right after
 * 06:00 AM (or after a manual refresh), grow gradually over the next 24 hours with organic
 * up/down trading swings, and dynamically swap rankings over time.
 */
export function getDemoLeaderboardForCycle(
  cycleIndex: number,
  options?: DemoLeaderboardTimeOptions
): LeaderboardTrader[] {
  const rng = mulberry32(cycleIndex * 7919 + 131);

  // Fisher-Yates shuffle a copy of TRADER_POOL deterministically for this cycle
  const shuffled = [...TRADER_POOL];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  const picked = shuffled.slice(0, LEADERBOARD_SIZE);
  const hasTimeContext =
    typeof options?.utcNowMs === 'number' &&
    (typeof options?.anchorMs === 'number' || typeof options?.cycleStartMs === 'number');

  // 24-hour progression ratio in [0, 1] measured from 06:00 AM (or manual refresh anchor)
  let progress = 1;
  let tickBucket = 0;
  if (hasTimeContext) {
    const anchor = options!.anchorMs ?? options!.cycleStartMs ?? 0;
    const end = options!.cycleEndMs ?? anchor + 86_400_000;
    const now = options!.utcNowMs!;
    const spanMs = Math.max(60_000, end - anchor);
    const elapsedMs = Math.max(0, Math.min(spanMs, now - anchor));
    // Step progression strictly on 2-hour intervals so profits & ranks shift calmly
    const TWO_HOURS_MS = 7_200_000;
    const steppedElapsedMs = Math.floor(elapsedMs / TWO_HOURS_MS) * TWO_HOURS_MS;
    progress = steppedElapsedMs / spanMs;
    tickBucket = Math.floor(steppedElapsedMs / TWO_HOURS_MS);
  }

  const rawPeaks = PEAK_PROFITS.map((base, idx) => {
    const factor = 0.86 + rng() * 0.28;
    if (idx < 4 && rng() > 0.25) {
      return Number((30200 + (4 - idx) * 1450 + rng() * 1400).toFixed(2));
    }
    return Number((base * factor).toFixed(2));
  }).sort((a, b) => b - a);

  const traders: LeaderboardTrader[] = picked.map((seed, idx) => {
    const peakProfit = rawPeaks[idx] ?? 3800;
    // Right after 06:00 AM / refresh, traders start from small balances ($12 - $195)
    const startProfit = 12 + rng() * 183;
    const growthExp = 0.72 + rng() * 0.28;
    const phaseA = rng() * Math.PI * 2;
    const phaseB = rng() * Math.PI * 2;
    const freqA = 0.55 + rng() * 0.45; // smooth shift across 2-hour intervals
    const freqB = 1.15 + rng() * 0.65;
    const momentumDrift = 0.88 + rng() * 0.24;
    const targetTrades = 28 + Math.floor(rng() * 64);
    const winRatio = 0.56 + rng() * 0.2;
    const minTrade = 10 + Math.floor(rng() * 4) * 5;
    const maxTrade = Math.min(3000, 450 + Math.floor(rng() * 12) * 200);

    let profit: number;
    let tradesCount: number;

    if (!hasTimeContext) {
      profit = Number(peakProfit.toFixed(2));
      tradesCount = targetTrades;
    } else {
      // Smooth 24h organic climb from startProfit -> peakProfit (stepped every 2 hours)
      const curvedProgress = Math.pow(progress, growthExp);
      const baseLevel = startProfit + (peakProfit - startProfit) * curvedProgress * momentumDrift;

      // Occasional modest pullback/surge every 2 hours so ranks swap naturally
      const waveA = Math.sin(tickBucket * freqA + phaseA);
      const waveB = Math.cos(tickBucket * freqB + phaseB);
      const stepRng = mulberry32(cycleIndex * 31337 + idx * 997 + tickBucket * 17);
      const microShock = (stepRng() - 0.46) * 2;

      const relSwingAmp = progress < 0.05 ? 0.22 : 0.07 + (idx / LEADERBOARD_SIZE) * 0.07;
      const absSwingFloor = 8 + Math.min(90, baseLevel * 0.14);
      const delta =
        tickBucket === 0
          ? 0
          : (waveA * 0.55 + waveB * 0.3 + microShock * 0.35) *
            Math.max(absSwingFloor, baseLevel * relSwingAmp);

      profit = Number(Math.max(5.5, baseLevel + delta).toFixed(2));
      tradesCount = Math.max(1, Math.round(1 + (targetTrades - 1) * Math.pow(progress, 0.82)));
    }

    const profitableTrades = Math.min(
      tradesCount,
      Math.max(1, Math.round(tradesCount * winRatio))
    );
    const avgProfit = Number((profit / Math.max(1, profitableTrades)).toFixed(2));
    const plusCap = profit >= 30000;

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
      minTrade,
      maxTrade: Math.max(minTrade, maxTrade),
    };
  });

  // Sort by current dynamic profit descending so traders naturally swap positions
  traders.sort((a, b) => b.profit - a.profit);
  return traders.map((tr, idx) => ({ ...tr, rank: idx + 1 }));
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

const MIN_RANK_100_PROFIT = 300;

export function formatLeaderboardPosition(rank: number | null | undefined): string {
  if (rank === null || rank === undefined || !Number.isFinite(rank) || rank > 100) {
    return '100+';
  }
  return String(Math.max(1, Math.round(rank)));
}

function computeOutOfListRank(
  netProfit: number,
  listCutoffProfit: number,
  listSize: number
): number {
  if (netProfit <= 0) {
    return 101; // Displays as "100+"
  }
  const minThreshold = Math.min(MIN_RANK_100_PROFIT, Math.max(10, listCutoffProfit * 0.15));
  if (netProfit < minThreshold) {
    return 101; // Displays as "100+"
  }
  const cutoff = Math.max(minThreshold + 10, listCutoffProfit);
  if (netProfit >= cutoff) {
    return listSize + 1;
  }
  const t = (cutoff - netProfit) / (cutoff - minThreshold);
  return Math.min(100, Math.max(listSize + 1, Math.round(listSize + 1 + t * (100 - listSize - 1))));
}

export function mergeLeaderboardWithVipOverrides({
  demoTraders,
  vipOverrides,
  currentAuthUid,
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
  const targetSize = Math.max(LEADERBOARD_SIZE, demoTraders.length);
  const slots: Array<LeaderboardTrader | null> = Array.from({ length: targetSize }, () => null);
  const autoCandidates: LeaderboardTrader[] = [...demoTraders];

  // Exclude global refresh signal markers and expire any overrides saved before the active cutoff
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
    const isPinnedPosition = ov.position >= 1 && ov.position <= 20;

    // For auto-synced live-trade entries (position === 0) belonging to me, reflect exact local live stats
    const effectiveProfit = isMe && !isPinnedPosition && hasLiveTrades
      ? currentUser.netProfit
      : ov.netProfit;

    const tradesCount = hasLiveTrades ? currentUser.tradesCount : 42;
    const profitableTrades = hasLiveTrades
      ? currentUser.profitableTrades
      : effectiveProfit < 0
      ? 12
      : 29;
    const avgProfit = hasLiveTrades
      ? currentUser.avgProfit
      : Number((effectiveProfit / Math.max(1, profitableTrades)).toFixed(2));

    const trader: LeaderboardTrader = {
      rank: 0,
      name: ov.displayName,
      country: ov.country,
      flagIcon: getLeaderboardFlagIcon(ov.country),
      avatarIcon: ov.avatarUrl || '/assets/icons/more/lb_user_default.png',
      profit: effectiveProfit,
      profitDisplay: undefined,
      tradesCount,
      profitableTrades,
      avgProfit,
      minTrade: isMe && currentUser.minTrade > 0 ? currentUser.minTrade : 25,
      maxTrade: isMe && currentUser.maxTrade > 0 ? currentUser.maxTrade : 1500,
      isCurrentUser: isMe,
      isVipPinned: isPinnedPosition,
    };

    if (isPinnedPosition && slots[ov.position - 1] === null) {
      slots[ov.position - 1] = trader;
    } else if (effectiveProfit > 0 || isPinnedPosition) {
      autoCandidates.push(trader);
    }
  }

  // Add current user's live trading stats whenever they have settled Live Balance trades in this cycle (and no override)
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

  // Sort remaining candidates by profit descending (with pinned VIP overrides prioritized on ties)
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
  const myIsManualPin = Boolean(myOverride && myOverride.position >= 1 && myOverride.position <= 20);
  const userDisplayProfit = myIsManualPin
    ? myOverride!.netProfit
    : currentUser.tradesCount > 0
    ? currentUser.netProfit
    : myOverride
    ? myOverride.netProfit
    : 0;
  const naturalCutoff = demoTraders[demoTraders.length - 1]?.profit ?? 4000;
  const unpinnedLast = [...rankedList].reverse().find((r) => !r.isVipPinned)?.profit;
  const listCutoffProfit = unpinnedLast ?? naturalCutoff;

  let userRank: number | null = null;
  if (foundMe) {
    userRank = foundMe.rank;
  } else {
    userRank = computeOutOfListRank(userDisplayProfit, listCutoffProfit, targetSize);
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
