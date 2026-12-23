import {
  AssetPair,
  Candle,
  CandleSignal,
  TimeframeKey,
  VipIndicatorConfig,
} from '../types/trading';
import { TIMEFRAME_MS } from '../data/chartTools';

/**
 * Global UTC-anchored deterministic market engine.
 *
 * Every device, browser, user, and country running the same UTC clock computes
 * the exact same historical candles, support/resistance swings, body sizes,
 * upper/lower wicks, intra-candle live tick trajectory, and exact open/close
 * timestamps — with zero backend lag and zero drift after tab minimize.
 */

const CHUNK_SIZE = 120; // Candles per deterministic Brownian-bridge chunk
const SUB_STEPS = 240; // Fast high-resolution intra-candle keyframes (~250ms on 1m candles)
const MAX_CACHED_CHUNKS = 320;
const MAX_CACHED_PATHS = 64;

const SIZE_TIERS = [0.05, 0.22, 0.42, 0.68, 0.98, 1.28, 1.62];

function hashString(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

function mixSeed(a: number, b: number, c: number): number {
  let h = (a ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (b + 0x85ebca6b), 0xc2b2ae35) >>> 0;
  h = Math.imul(h ^ (c + 0x27d4eb2f), 0x165667b1) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickSizeFactor(rng: () => number): number {
  const r = rng();
  const base =
    r < 0.13
      ? SIZE_TIERS[0] // micro / doji
      : r < 0.33
      ? SIZE_TIERS[1] // small body
      : r < 0.61
      ? SIZE_TIERS[2] // medium-small body
      : r < 0.82
      ? SIZE_TIERS[3] // medium body
      : r < 0.92
      ? SIZE_TIERS[4] // medium-strong body
      : r < 0.97
      ? SIZE_TIERS[5] // strong body
      : SIZE_TIERS[6]; // capped upper-medium impulse body
  return base * (0.88 + rng() * 0.24);
}

type CandleArchetype =
  | 'doji'
  | 'dragonfly'
  | 'gravestone'
  | 'pin_bull'
  | 'pin_bear'
  | 'spinning'
  | 'balanced'
  | 'momentum'
  | 'marubozu';

function pickArchetype(rng: () => number, sizeFactor: number): CandleArchetype {
  const r = rng();
  if (sizeFactor <= 0.11) {
    if (r < 0.46) return 'doji';
    if (r < 0.73) return 'dragonfly';
    return 'gravestone';
  }
  if (sizeFactor <= 0.36) {
    if (r < 0.30) return 'pin_bull';
    if (r < 0.60) return 'pin_bear';
    return 'spinning';
  }
  if (sizeFactor >= 1.05) {
    return r < 0.42 ? 'marubozu' : 'momentum';
  }
  if (r < 0.18) return 'pin_bull';
  if (r < 0.36) return 'pin_bear';
  return 'balanced';
}

function pickArchetypeWicks(
  rng: () => number,
  baseUnit: number,
  archetype: CandleArchetype,
  isBullish: boolean
): { wickUp: number; wickDown: number } {
  switch (archetype) {
    case 'doji':
      return {
        wickUp: baseUnit * (0.45 + rng() * 0.95),
        wickDown: baseUnit * (0.45 + rng() * 0.95),
      };
    case 'dragonfly':
      return {
        wickUp: baseUnit * (0.0 + rng() * 0.10),
        wickDown: baseUnit * (1.15 + rng() * 1.15),
      };
    case 'gravestone':
      return {
        wickUp: baseUnit * (1.15 + rng() * 1.15),
        wickDown: baseUnit * (0.0 + rng() * 0.10),
      };
    case 'pin_bull':
      return {
        wickUp: baseUnit * (0.04 + rng() * 0.22),
        wickDown: baseUnit * (1.20 + rng() * 1.25),
      };
    case 'pin_bear':
      return {
        wickUp: baseUnit * (1.20 + rng() * 1.25),
        wickDown: baseUnit * (0.04 + rng() * 0.22),
      };
    case 'spinning':
      return {
        wickUp: baseUnit * (0.45 + rng() * 0.65),
        wickDown: baseUnit * (0.45 + rng() * 0.65),
      };
    case 'marubozu':
      return {
        wickUp: rng() < 0.55 ? 0 : baseUnit * (0.02 + rng() * 0.08),
        wickDown: rng() < 0.55 ? 0 : baseUnit * (0.02 + rng() * 0.08),
      };
    case 'momentum':
      return {
        wickUp: baseUnit * (isBullish ? 0.06 + rng() * 0.26 : 0.12 + rng() * 0.42),
        wickDown: baseUnit * (isBullish ? 0.12 + rng() * 0.42 : 0.06 + rng() * 0.26),
      };
    case 'balanced':
    default:
      return {
        wickUp: baseUnit * (0.14 + rng() * 0.56),
        wickDown: baseUnit * (0.14 + rng() * 0.56),
      };
  }
}

function pickLegLength(rng: () => number): number {
  const r = rng();
  if (r < 0.6) return 1 + Math.floor(rng() * 3); // 1–3 candles
  if (r < 0.88) return 4 + Math.floor(rng() * 3); // 4–6 candles
  return 7 + Math.floor(rng() * 4); // 7–10 candles
}

function getTfScale(stepMs: number): number {
  return Math.max(0.55, Math.min(2.6, Math.pow(stepMs / 60_000, 0.25)));
}

/**
 * Deterministic macro anchor price at chunk boundary `chunkIdx`.
 * Combines bounded multi-horizon waves + deterministic jitter so charts
 * naturally form shared Support & Resistance levels across every device.
 */
function getChunkBoundaryPrice(
  pair: AssetPair,
  pairHash: number,
  tfHash: number,
  stepMs: number,
  chunkIdx: number
): number {
  const tfScale = getTfScale(stepMs);
  const phase1 = ((pairHash % 360) * Math.PI) / 180;
  const phase2 = ((tfHash % 360) * Math.PI) / 180;

  const wave1 = Math.sin(chunkIdx * 0.63 + phase1) * 5.2;
  const wave2 = Math.cos(chunkIdx * 1.37 + phase1 * 0.7 + phase2) * 3.1;
  const rng = mulberry32(mixSeed(pairHash, tfHash, chunkIdx * 7919 + 31));
  const jitter = (rng() - 0.5) * 6.5;

  const raw = pair.basePrice + (wave1 + wave2 + jitter) * pair.volatility * tfScale;
  return Number(Math.max(pair.priceStep * 8, raw).toFixed(pair.decimals));
}

const chunkCache = new Map<string, Candle[]>();
const intraPathCache = new Map<string, Float64Array>();
interface QuoteTickTimeline {
  progress: Float64Array;
  values: Float64Array;
}
const quoteTimelineCache = new Map<string, QuoteTickTimeline>();

function setBoundedCache<K, V>(map: Map<K, V>, max: number, key: K, value: V): void {
  if (map.size >= max) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

/**
 * Returns the exact deterministic 120-candle chunk `[chunkIdx * CHUNK_SIZE .. (chunkIdx+1)*CHUNK_SIZE - 1]`.
 */
function getDeterministicChunk(
  pair: AssetPair,
  timeframe: TimeframeKey,
  chunkIdx: number
): Candle[] {
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const cacheKey = `${pair.id}|${timeframe}|${chunkIdx}`;
  const cached = chunkCache.get(cacheKey);
  if (cached) return cached;

  const pairHash = hashString(pair.id);
  const tfHash = hashString(timeframe);
  const tfScale = getTfScale(stepMs);

  const startPrice = getChunkBoundaryPrice(pair, pairHash, tfHash, stepMs, chunkIdx);
  const endPrice = getChunkBoundaryPrice(pair, pairHash, tfHash, stepMs, chunkIdx + 1);

  const rng = mulberry32(mixSeed(pairHash, tfHash, chunkIdx));

  let legDir = rng() < 0.5 ? 1 : -1;
  let legLeft = pickLegLength(rng);
  const rawMoves = new Array<number>(CHUNK_SIZE);
  const rawSizeFactors = new Array<number>(CHUNK_SIZE);
  let rawSum = 0;

  for (let i = 0; i < CHUNK_SIZE; i++) {
    if (legLeft <= 0) {
      legDir *= -1;
      legLeft = pickLegLength(rng);
    }
    legLeft--;

    const candleDir = legLeft >= 2 && rng() < 0.22 ? -legDir : legDir;
    const sizeFactor = pickSizeFactor(rng);
    const bodySpan = pair.volatility * 3.15 * tfScale * sizeFactor;
    const move = candleDir * bodySpan;
    rawMoves[i] = move;
    rawSizeFactors[i] = sizeFactor;
    rawSum += move;
  }

  // Exact Brownian bridge correction so chunk lands identically at endPrice (zero seams)
  const driftCorrection = (endPrice - startPrice - rawSum) / CHUNK_SIZE;

  const candles: Candle[] = new Array(CHUNK_SIZE);
  const baseSlot = chunkIdx * CHUNK_SIZE;
  let prevClose = startPrice;

  for (let i = 0; i < CHUNK_SIZE; i++) {
    const slot = baseSlot + i;
    const openTime = slot * stepMs;
    const open = prevClose;

    const isLastInChunk = i === CHUNK_SIZE - 1;
    const nextRaw = isLastInChunk ? endPrice : open + rawMoves[i] + driftCorrection;
    const close = Number(Math.max(pair.priceStep * 5, nextRaw).toFixed(pair.decimals));

    const effectiveSize = Math.max(
      rawSizeFactors[i] * 0.85,
      Math.abs(close - open) / Math.max(pair.volatility * 3.15 * tfScale, pair.priceStep)
    );
    const archetype = pickArchetype(rng, effectiveSize);
    const wickUnit = pair.volatility * 1.12 * tfScale;
    const { wickUp, wickDown } = pickArchetypeWicks(rng, wickUnit, archetype, close >= open);

    const high = Number((Math.max(open, close) + wickUp).toFixed(pair.decimals));
    const low = Number(Math.max(pair.priceStep * 2, Math.min(open, close) - wickDown).toFixed(pair.decimals));

    candles[i] = { time: openTime, open, high, low, close };
    prevClose = close;
  }

  setBoundedCache(chunkCache, MAX_CACHED_CHUNKS, cacheKey, candles);
  return candles;
}

/**
 * Returns the exact final (fully closed) candle for any global UTC slot index.
 */
export function getDeterministicClosedCandle(
  pair: AssetPair,
  timeframe: TimeframeKey,
  slotIndex: number
): Candle {
  const chunkIdx = Math.floor(slotIndex / CHUNK_SIZE);
  const offset = ((slotIndex % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const chunk = getDeterministicChunk(pair, timeframe, chunkIdx);
  return chunk[offset];
}

/**
 * Builds a deterministic, smooth, realistic intra-candle trajectory visiting
 * both `low` and `high` before settling identically at `close`.
 */
function getIntraCandlePath(
  pair: AssetPair,
  timeframe: TimeframeKey,
  slotIndex: number,
  target: Candle
): Float64Array {
  const key = `${pair.id}|${timeframe}|${slotIndex}`;
  const cached = intraPathCache.get(key);
  if (cached) return cached;

  const pairHash = hashString(pair.id);
  const tfHash = hashString(timeframe);
  const rng = mulberry32(mixSeed(pairHash, tfHash, slotIndex ^ 0x51a7b3c9));

  const path = new Float64Array(SUB_STEPS + 1);
  const range = Math.max(pair.priceStep * 0.5, target.high - target.low);
  const bullish = target.close >= target.open;
  const midPrice = (target.high + target.low) * 0.5;

  // Build 5–7 organic intra-candle reversal waves that sweep both low & high naturally
  // while keeping fast, lively up/down market pressure like a real chart feed.
  const waveCount = 5 + Math.floor(rng() * 3); // 5, 6, or 7 waves
  const anchors: { idx: number; val: number }[] = [{ idx: 0, val: target.open }];

  const minSeg = Math.floor(SUB_STEPS / (waveCount * 1.45));
  const internalIndices: number[] = [];
  for (let w = 1; w < waveCount; w++) {
    const ideal = (w / waveCount) * SUB_STEPS;
    const jitter = (rng() - 0.5) * (SUB_STEPS / waveCount) * 0.48;
    const rawIdx = Math.round(ideal + jitter);
    const prevIdx = internalIndices.length > 0 ? internalIndices[internalIndices.length - 1] : 0;
    const clamped = Math.max(
      prevIdx + Math.max(6, minSeg),
      Math.min(SUB_STEPS - (waveCount - w) * Math.max(6, minSeg), rawIdx)
    );
    internalIndices.push(clamped);
  }

  // Pick two distinct anchor slots to hit exact wick extremes (low & high)
  const extremeSlotA = Math.floor(rng() * Math.max(1, Math.min(2, internalIndices.length - 1)));
  const extremeSlotB = Math.min(
    internalIndices.length - 1,
    extremeSlotA + 1 + Math.floor(rng() * Math.max(1, internalIndices.length - extremeSlotA - 1))
  );
  const sweepNormalOrder = rng() < 0.70;
  const firstIsLow = bullish ? sweepNormalOrder : !sweepNormalOrder;
  const valA = firstIsLow ? target.low : target.high;
  const valB = firstIsLow ? target.high : target.low;

  for (let w = 0; w < internalIndices.length; w++) {
    let val: number;
    if (w === extremeSlotA) {
      val = valA;
    } else if (w === extremeSlotB) {
      val = valB;
    } else {
      // Alternate swings across the candle range with organic pullback amplitudes
      const prevVal = anchors[anchors.length - 1].val;
      const pushDir = prevVal >= midPrice ? -1 : 1;
      const swingSpan = range * (0.28 + rng() * 0.58);
      val = Math.max(target.low, Math.min(target.high, prevVal + pushDir * swingSpan));
    }
    anchors.push({ idx: internalIndices[w], val });
  }
  anchors.push({ idx: SUB_STEPS, val: target.close });

  const fillBridge = (
    startIdx: number,
    endIdx: number,
    startVal: number,
    endVal: number
  ) => {
    const span = Math.max(1, endIdx - startIdx);
    const noiseScale = range * 0.28;
    let prevNoise = 0;

    path[startIdx] = startVal;
    for (let i = 1; i < span; i++) {
      const frac = i / span;
      const base = startVal + (endVal - startVal) * frac;
      // Snappy lively micro-oscillation that vanishes cleanly at anchor points
      const env = Math.sin(frac * Math.PI);
      const impulseRoll = rng();
      const burst = impulseRoll < 0.14 ? 0.25 : impulseRoll < 0.72 ? 1.0 : 1.95;
      const step = (rng() - 0.5) * noiseScale * burst;
      prevNoise = prevNoise * 0.34 + step * 0.66;
      const raw = base + prevNoise * env;
      path[startIdx + i] = Math.max(target.low, Math.min(target.high, raw));
    }
    path[endIdx] = endVal;
  };

  for (let a = 0; a < anchors.length - 1; a++) {
    fillBridge(anchors[a].idx, anchors[a + 1].idx, anchors[a].val, anchors[a + 1].val);
  }

  // Enforce exact final endpoint precision
  path[0] = target.open;
  path[SUB_STEPS] = target.close;

  setBoundedCache(intraPathCache, MAX_CACHED_PATHS, key, path);
  return path;
}

/**
 * Builds an irregular discrete quote-tick schedule from the smooth intra-candle path
 * so candles move with authentic tick-pause-snap ("bejhe bejhe") live feed rhythm
 * while keeping exact UTC sync across every device.
 */
function getQuoteTickTimeline(
  pair: AssetPair,
  timeframe: TimeframeKey,
  slotIndex: number,
  target: Candle,
  path: Float64Array
): QuoteTickTimeline {
  const key = `${pair.id}|${timeframe}|${slotIndex}`;
  const cached = quoteTimelineCache.get(key);
  if (cached) return cached;

  const pairHash = hashString(pair.id);
  const tfHash = hashString(timeframe);
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const rng = mulberry32(mixSeed(pairHash, tfHash, slotIndex ^ 0x9b37f125));

  // Target realistic irregular tick count (~90-145 quotes on 1m, fewer on 5s, capped on 1h+)
  const minSubStep = stepMs <= 10_000 ? 1 : stepMs <= 30_000 ? 1 : 1;
  const maxJump = stepMs <= 10_000 ? 3 : stepMs <= 60_000 ? 4 : 3;

  const progList: number[] = [0];
  const valList: number[] = [path[0]];

  let i = 0;
  while (i < SUB_STEPS) {
    const roll = rng();
    // Mix of rapid double-ticks, crisp standard snaps, and tiny hesitations/glitches
    let step: number;
    if (roll < 0.24) {
      step = minSubStep; // rapid snap / double-tick
    } else if (roll < 0.64) {
      step = 1 + Math.floor(rng() * 2); // normal tick jump
    } else if (roll < 0.86) {
      step = Math.min(maxJump, 2 + Math.floor(rng() * 2)); // brief pause then bigger jump
    } else {
      // Micro hesitation holding near same price briefly then snapping
      step = Math.min(maxJump, 2 + Math.floor(rng() * 3));
    }

    const nextI = Math.min(SUB_STEPS, i + step);
    // Offset progress slightly so pauses and rapid bursts feel genuinely irregular
    const rawProg = nextI / SUB_STEPS;
    const prevProg = progList[progList.length - 1];
    const jittered =
      nextI === SUB_STEPS
        ? 1
        : Math.max(prevProg + 0.0015, Math.min(0.996, rawProg + (rng() - 0.45) * 0.006));

    // Occasionally hold exact previous quote value (authentic frozen tick / glitch pause)
    const holdQuote = nextI < SUB_STEPS && nextI - i === 1 && rng() < 0.12;
    const val = holdQuote ? valList[valList.length - 1] : path[nextI];

    progList.push(jittered);
    valList.push(val);
    i = nextI;
  }

  // Ensure exact final endpoint precision
  progList[progList.length - 1] = 1;
  valList[valList.length - 1] = target.close;

  const timeline: QuoteTickTimeline = {
    progress: Float64Array.from(progList),
    values: Float64Array.from(valList),
  };
  setBoundedCache(quoteTimelineCache, MAX_CACHED_PATHS, key, timeline);
  return timeline;
}

export interface DeterministicLiveSnapshot {
  candle: Candle;
  livePrice: number; // high-precision target price (decimals + 1)
  displayPrice: number; // rounded display price (decimals)
  prevClosedCandle: Candle;
}

/**
 * Computes the EXACT globally-synchronized running candle & live price
 * for any pair, timeframe, and UTC millisecond timestamp.
 */
export function getDeterministicLiveSnapshot(
  pair: AssetPair,
  timeframe: TimeframeKey,
  nowMs: number
): DeterministicLiveSnapshot {
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const slotIndex = Math.floor(nowMs / stepMs);
  const slotOpenMs = slotIndex * stepMs;

  const target = getDeterministicClosedCandle(pair, timeframe, slotIndex);
  const prevClosedCandle = getDeterministicClosedCandle(pair, timeframe, slotIndex - 1);
  const path = getIntraCandlePath(pair, timeframe, slotIndex, target);
  const timeline = getQuoteTickTimeline(pair, timeframe, slotIndex, target, path);

  const progress = Math.max(0, Math.min(1, (nowMs - slotOpenMs) / stepMs));
  // Binary search latest discrete quote timestamp <= progress (stepped tick-pause-snap feel)
  const ts = timeline.progress;
  const vals = timeline.values;
  let lo = 0;
  let hi = ts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ts[mid] <= progress) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }

  const discretePrice = vals[lo];
  const livePrice = Number(discretePrice.toFixed(pair.decimals + 1));
  const displayPrice = Number(discretePrice.toFixed(pair.decimals));

  let runningHigh = target.open;
  let runningLow = target.open;
  for (let i = 1; i <= lo; i++) {
    if (vals[i] > runningHigh) runningHigh = vals[i];
    if (vals[i] < runningLow) runningLow = vals[i];
  }
  if (displayPrice > runningHigh) runningHigh = displayPrice;
  if (displayPrice < runningLow) runningLow = displayPrice;

  const candle: Candle = {
    time: slotOpenMs,
    open: target.open,
    high: Number(runningHigh.toFixed(pair.decimals)),
    low: Number(runningLow.toFixed(pair.decimals)),
    close: displayPrice,
  };

  return { candle, livePrice, displayPrice, prevClosedCandle };
}

function getDeterministicTriggerOffsetMs(
  timingMode: VipIndicatorConfig['timingMode'],
  stepMs: number
): number {
  if (timingMode === 'before_1m') {
    return Math.max(0, stepMs - 60_000);
  }
  if (timingMode === 'exact_30') {
    return stepMs >= 35_000 ? stepMs - 30_000 : Math.round(stepMs * 0.5);
  }
  return stepMs >= 25_000 ? stepMs - 20_000 : Math.round(stepMs * (40 / 60));
}

/**
 * Generates 100%-accurate deterministic VIP Indicator BUY/SELL signals directly from
 * the global UTC candle engine, strictly matching spacingMode, strengthMode, and timingMode.
 */
export function getDeterministicVipSignals(
  pair: AssetPair,
  timeframe: TimeframeKey,
  nowMs: number,
  config: Pick<VipIndicatorConfig, 'spacingMode' | 'strengthMode' | 'timingMode'>,
  historyCount = 96
): CandleSignal[] {
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const currentSlot = Math.floor(nowMs / stepMs);
  const startSlot = currentSlot - historyCount;
  const tfScale = getTfScale(stepMs);
  const vol = pair.volatility * tfScale;
  const triggerOffsetMs = getDeterministicTriggerOffsetMs(config.timingMode, stepMs);

  const pairHash = hashString(pair.id);
  const tfHash = hashString(timeframe);
  const out: CandleSignal[] = [];

  const classifyCandidate = (
    targetCandle: Candle
  ): { direction: 'buy' | 'sell'; strength: CandleSignal['strength'] } | null => {
    const body = targetCandle.close - targetCandle.open;
    const absBody = Math.abs(body);
    // Skip zero-body flat ties so direction is strictly unambiguous (100% accuracy)
    if (absBody < pair.priceStep * 0.5) return null;

    const direction: 'buy' | 'sell' = body > 0 ? 'buy' : 'sell';
    const isDoji = absBody <= vol * 0.55;
    const isStrong = absBody >= vol * 2.15;
    const strength: CandleSignal['strength'] = isDoji
      ? 'doji'
      : isStrong
      ? 'strong'
      : 'medium';

    if (config.strengthMode === 'medium_only') {
      if (strength !== 'medium') return null;
    } else if (config.strengthMode === 'strong_with_doji') {
      if (strength !== 'strong' && strength !== 'doji') return null;
    }
    return { direction, strength };
  };

  let slot = startSlot;
  while (slot <= currentSlot) {
    const sigCandle = getDeterministicClosedCandle(pair, timeframe, slot);
    const targetCandle = getDeterministicClosedCandle(pair, timeframe, slot + 1);
    const candidate = classifyCandidate(targetCandle);

    if (candidate) {
      out.push({
        id: `vip-${pair.id}-${timeframe}-${sigCandle.time}`,
        pairId: pair.id,
        signalCandleTime: sigCandle.time,
        targetCandleTime: targetCandle.time,
        direction: candidate.direction,
        strength: candidate.strength,
        triggerAtMs: sigCandle.time + triggerOffsetMs,
        isHistorical: slot < currentSlot,
      });

      if (config.spacingMode === 'every_candle') {
        slot += 1;
      } else if (config.spacingMode === 'fast_1_2') {
        const rng = mulberry32(mixSeed(pairHash, tfHash, slot ^ 0x3a2f1d));
        slot += 2 + Math.floor(rng() * 2); // 1 or 2 skipped candles
      } else {
        const rng = mulberry32(mixSeed(pairHash, tfHash, slot ^ 0x3a2f1d));
        slot += 2 + Math.floor(rng() * 3); // 1, 2, or 3 skipped candles
      }
      continue;
    }

    slot += 1;
  }

  return out;
}

/**
 * Generates the exact globally-synchronized history (default 4,320 candles)
 * ending with the live running candle at UTC timestamp `nowMs`.
 */
export function getDeterministicCandlesAtTime(
  pair: AssetPair,
  timeframe: TimeframeKey,
  nowMs: number,
  count = 4320
): Candle[] {
  const stepMs = TIMEFRAME_MS[timeframe] ?? 60_000;
  const currentSlot = Math.floor(nowMs / stepMs);
  const startSlot = currentSlot - count + 1;
  const out: Candle[] = new Array(count);

  let idx = 0;
  let slot = startSlot;
  while (slot < currentSlot) {
    const chunkIdx = Math.floor(slot / CHUNK_SIZE);
    const offset = ((slot % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
    const chunk = getDeterministicChunk(pair, timeframe, chunkIdx);
    const remainingInChunk = CHUNK_SIZE - offset;
    const remainingNeeded = currentSlot - slot;
    const take = Math.min(remainingInChunk, remainingNeeded);
    for (let k = 0; k < take; k++) {
      out[idx++] = chunk[offset + k];
    }
    slot += take;
  }

  const live = getDeterministicLiveSnapshot(pair, timeframe, nowMs);
  out[idx] = live.candle;
  return out;
}
