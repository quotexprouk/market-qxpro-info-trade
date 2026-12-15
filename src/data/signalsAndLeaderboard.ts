import { AssetPair } from '../types/trading';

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

const FLAG_BY_COUNTRY: Record<string, string> = {
  India: '/assets/icons/currencies/cur_inr.png',
  Bangladesh: '/assets/icons/more/lb_bd_flag.png',
  Brazil: '/assets/icons/currencies/cur_brl.png',
  Indonesia: '/assets/icons/currencies/cur_idr.png',
  Malaysia: '/assets/icons/currencies/cur_myr.png',
  UK: '/assets/icons/currencies/cur_gbp.png',
  USA: '/assets/icons/currencies/cur_usd.png',
};

const BASE_DEMO_TRADERS: Array<{
  name: string;
  country: string;
  avatarIcon: string;
  profit: number;
  plusCap?: boolean;
  tradesCount: number;
  profitableTrades: number;
  avgProfit: number;
  minTrade: number;
  maxTrade: number;
}> = [
  {
    name: 'ZORO TRADER',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_zoro_avatar.png',
    profit: 34210.0,
    plusCap: true,
    tradesCount: 68,
    profitableTrades: 45,
    avgProfit: 790.09,
    minTrade: 10,
    maxTrade: 3000,
  },
  {
    name: 'AC_Trader',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_tg_avatar.png',
    profit: 31450.0,
    plusCap: true,
    tradesCount: 54,
    profitableTrades: 39,
    avgProfit: 684.2,
    minTrade: 25,
    maxTrade: 2500,
  },
  {
    name: 'ROHIT TRADING ...',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 28510.0,
    tradesCount: 72,
    profitableTrades: 49,
    avgProfit: 581.84,
    minTrade: 20,
    maxTrade: 2000,
  },
  {
    name: 'J singh vip',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 26060.0,
    tradesCount: 61,
    profitableTrades: 41,
    avgProfit: 635.61,
    minTrade: 15,
    maxTrade: 2200,
  },
  {
    name: 'TBM ONYX BOT',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 20640.0,
    tradesCount: 84,
    profitableTrades: 52,
    avgProfit: 396.92,
    minTrade: 10,
    maxTrade: 1500,
  },
  {
    name: 'The Alpha Trader',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 18686.7,
    tradesCount: 47,
    profitableTrades: 33,
    avgProfit: 566.26,
    minTrade: 50,
    maxTrade: 1800,
  },
  {
    name: '#96997262',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 17809.08,
    tradesCount: 52,
    profitableTrades: 35,
    avgProfit: 508.83,
    minTrade: 20,
    maxTrade: 1500,
  },
  {
    name: 'Tradernaaz',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 16885.0,
    tradesCount: 49,
    profitableTrades: 32,
    avgProfit: 527.65,
    minTrade: 10,
    maxTrade: 1200,
  },
  {
    name: 'TR Rajon6',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 16150.0,
    tradesCount: 64,
    profitableTrades: 41,
    avgProfit: 393.9,
    minTrade: 10,
    maxTrade: 1000,
  },
  {
    name: 'Rider Trader',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 15280.0,
    tradesCount: 44,
    profitableTrades: 29,
    avgProfit: 526.89,
    minTrade: 25,
    maxTrade: 1400,
  },
  {
    name: 'RUPESH MAHAD...',
    country: 'India',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 15213.62,
    tradesCount: 58,
    profitableTrades: 38,
    avgProfit: 400.36,
    minTrade: 15,
    maxTrade: 1100,
  },
  {
    name: '@Qxmstr247 - Vi...',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 13161.29,
    tradesCount: 41,
    profitableTrades: 27,
    avgProfit: 487.45,
    minTrade: 20,
    maxTrade: 1000,
  },
  {
    name: 'TOP1 FX Pro',
    country: 'Indonesia',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 12256.4,
    tradesCount: 39,
    profitableTrades: 26,
    avgProfit: 471.4,
    minTrade: 15,
    maxTrade: 950,
  },
  {
    name: 'Z D T',
    country: 'Malaysia',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 11280.0,
    tradesCount: 36,
    profitableTrades: 24,
    avgProfit: 470.0,
    minTrade: 10,
    maxTrade: 900,
  },
  {
    name: 'Trade With Hass...',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 10821.0,
    tradesCount: 42,
    profitableTrades: 27,
    avgProfit: 400.78,
    minTrade: 10,
    maxTrade: 800,
  },
  {
    name: 'Manob Seba Tra...',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 10630.32,
    tradesCount: 38,
    profitableTrades: 25,
    avgProfit: 425.21,
    minTrade: 15,
    maxTrade: 750,
  },
  {
    name: 'CandleSniper_BD',
    country: 'Bangladesh',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 10405.0,
    tradesCount: 33,
    profitableTrades: 22,
    avgProfit: 472.95,
    minTrade: 20,
    maxTrade: 850,
  },
  {
    name: '#87468904',
    country: 'Brazil',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 10294.68,
    tradesCount: 35,
    profitableTrades: 23,
    avgProfit: 447.59,
    minTrade: 10,
    maxTrade: 700,
  },
  {
    name: 'ApexScalper',
    country: 'UK',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 9420.5,
    tradesCount: 31,
    profitableTrades: 21,
    avgProfit: 448.59,
    minTrade: 25,
    maxTrade: 600,
  },
  {
    name: 'NovaFX_Official',
    country: 'USA',
    avatarIcon: '/assets/icons/more/lb_user_default.png',
    profit: 8890.25,
    tradesCount: 29,
    profitableTrades: 19,
    avgProfit: 467.9,
    minTrade: 10,
    maxTrade: 550,
  },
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
 * 24-hour Daily Leaderboard Cycle aligned strictly to 06:00 -> 06:00 UTC.
 */
export function getDailyLeaderboardCycle(utcNowMs: number) {
  const SIX_HOURS_MS = 6 * 3600_000;
  const DAY_MS = 86_400_000;
  const shifted = utcNowMs - SIX_HOURS_MS;
  const cycleIndex = Math.floor(shifted / DAY_MS);
  const cycleStartMs = cycleIndex * DAY_MS + SIX_HOURS_MS;
  const cycleEndMs = cycleStartMs + DAY_MS;
  const remainingMs = Math.max(0, cycleEndMs - utcNowMs);

  return { cycleIndex, cycleStartMs, cycleEndMs, remainingMs };
}

// Baseline cycle index anchored on Dec 14, 2026 06:00 UTC
const BASE_CYCLE_INDEX = getDailyLeaderboardCycle(Date.UTC(2026, 11, 14, 17, 28, 33)).cycleIndex;

export function getDemoLeaderboardForCycle(cycleIndex: number): LeaderboardTrader[] {
  const delta = cycleIndex - BASE_CYCLE_INDEX;
  if (delta === 0) {
    return BASE_DEMO_TRADERS.map((t, idx) => ({
      rank: idx + 1,
      name: t.name,
      country: t.country,
      flagIcon: FLAG_BY_COUNTRY[t.country] ?? FLAG_BY_COUNTRY.Bangladesh,
      avatarIcon: t.avatarIcon,
      profit: t.profit,
      profitDisplay: t.plusCap ? '$30,000.00+' : undefined,
      tradesCount: t.tradesCount,
      profitableTrades: t.profitableTrades,
      avgProfit: t.avgProfit,
      minTrade: t.minTrade,
      maxTrade: t.maxTrade,
    }));
  }

  // Deterministic refreshed leaderboard on every new 06:00 -> 06:00 UTC 24h cycle
  const rng = mulberry32(cycleIndex * 7919 + 42);
  const rotated = [...BASE_DEMO_TRADERS]
    .map((t) => {
      const jitter = 0.86 + rng() * 0.28;
      const newProfit = Number((t.profit * jitter).toFixed(2));
      const newCount = Math.max(18, Math.round(t.tradesCount * (0.8 + rng() * 0.4)));
      const newWins = Math.min(
        newCount,
        Math.max(10, Math.round(newCount * (0.58 + rng() * 0.18)))
      );
      return {
        ...t,
        profit: newProfit,
        plusCap: newProfit >= 30000,
        tradesCount: newCount,
        profitableTrades: newWins,
        avgProfit: Number((newProfit / Math.max(1, newWins)).toFixed(2)),
      };
    })
    .sort((a, b) => b.profit - a.profit);

  return rotated.map((t, idx) => ({
    rank: idx + 1,
    name: t.name,
    country: t.country,
    flagIcon: FLAG_BY_COUNTRY[t.country] ?? FLAG_BY_COUNTRY.Bangladesh,
    avatarIcon: t.avatarIcon,
    profit: t.profit,
    profitDisplay: t.plusCap ? '$30,000.00+' : undefined,
    tradesCount: t.tradesCount,
    profitableTrades: t.profitableTrades,
    avgProfit: t.avgProfit,
    minTrade: t.minTrade,
    maxTrade: t.maxTrade,
  }));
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
