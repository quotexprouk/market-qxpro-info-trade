import { AssetPair, Candle, TimeframeKey } from '../types/trading';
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
const SUB_STEPS = 96; // Intra-candle deterministic price keyframes
const MAX_CACHED_CHUNKS = 320;
const MAX_CACHED_PATHS = 64;

const SIZE_TIERS = [0.06, 0.24, 0.44, 0.68, 0.96, 1.24, 1.52];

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

function pickWick(rng: () => number, baseUnit: number, sizeFactor: number): number {
  const r = rng();
  if (sizeFactor >= 1.0) {
    if (r < 0.34) return baseUnit * (0.04 + rng() * 0.08);
    if (r < 0.78) return baseUnit * (0.14 + rng() * 0.32);
    return baseUnit * (0.36 + rng() * 0.46);
  }
  if (sizeFactor <= 0.15) {
    if (r < 0.16) return baseUnit * (0.08 + rng() * 0.18);
    if (r < 0.64) return baseUnit * (0.32 + rng() * 0.56);
    return baseUnit * (0.86 + rng() * 1.12);
  }
  if (r < 0.26) return baseUnit * (0.04 + rng() * 0.14);
  if (r < 0.72) return baseUnit * (0.20 + rng() * 0.46);
  return baseUnit * (0.68 + rng() * 0.88);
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

    const candleDir = legLeft >= 2 && rng() < 0.16 ? -legDir : legDir;
    const sizeFactor = pickSizeFactor(rng);
    const bodySpan = pair.volatility * 3.1 * tfScale * sizeFactor;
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
      rawSizeFactors[i],
      Math.abs(close - open) / Math.max(pair.volatility * 3.1 * tfScale, pair.priceStep)
    );
    const wickUnit = pair.volatility * 1.12 * tfScale;
    const wickUp = pickWick(rng, wickUnit, effectiveSize);
    const wickDown = pickWick(rng, wickUnit, effectiveSize);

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

  // Determine exact anchor points where price naturally sweeps low & high wicks
  const sweepNormalOrder = rng() < 0.72;
  const firstIsLow = bullish ? sweepNormalOrder : !sweepNormalOrder;

  const idx1 = Math.max(
    6,
    Math.min(Math.floor(SUB_STEPS * 0.44), Math.floor(SUB_STEPS * (0.14 + rng() * 0.28)))
  );
  const idx2 = Math.max(
    idx1 + 10,
    Math.min(SUB_STEPS - 8, Math.floor(SUB_STEPS * (0.58 + rng() * 0.30)))
  );

  const p1 = firstIsLow ? target.low : target.high;
  const p2 = firstIsLow ? target.high : target.low;

  const fillBridge = (
    startIdx: number,
    endIdx: number,
    startVal: number,
    endVal: number
  ) => {
    const span = Math.max(1, endIdx - startIdx);
    const noiseScale = range * 0.14;
    let prevNoise = 0;

    path[startIdx] = startVal;
    for (let i = 1; i < span; i++) {
      const frac = i / span;
      const base = startVal + (endVal - startVal) * frac;
      // Brownian-like micro-noise envelope vanishes smoothly at anchors
      const env = Math.sin(frac * Math.PI);
      const step = (rng() - 0.5) * noiseScale;
      prevNoise = prevNoise * 0.62 + step * 0.38;
      const raw = base + prevNoise * env;
      path[startIdx + i] = Math.max(target.low, Math.min(target.high, raw));
    }
    path[endIdx] = endVal;
  };

  fillBridge(0, idx1, target.open, p1);
  fillBridge(idx1, idx2, p1, p2);
  fillBridge(idx2, SUB_STEPS, p2, target.close);

  // Enforce exact final endpoint precision
  path[0] = target.open;
  path[SUB_STEPS] = target.close;

  setBoundedCache(intraPathCache, MAX_CACHED_PATHS, key, path);
  return path;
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

  const progress = Math.max(0, Math.min(1, (nowMs - slotOpenMs) / stepMs));
  const exactSub = progress * SUB_STEPS;
  const i0 = Math.min(SUB_STEPS, Math.floor(exactSub));
  const i1 = Math.min(SUB_STEPS, i0 + 1);
  const frac = exactSub - i0;
  // Subtle smoothstep interpolation for silky 60fps/120fps tick motion
  const eased = frac * frac * (3 - 2 * frac);

  const interpPrice = path[i0] + (path[i1] - path[i0]) * eased;
  const livePrice = Number(interpPrice.toFixed(pair.decimals + 1));
  const displayPrice = Number(interpPrice.toFixed(pair.decimals));

  let runningHigh = target.open;
  let runningLow = target.open;
  for (let i = 1; i <= i0; i++) {
    if (path[i] > runningHigh) runningHigh = path[i];
    if (path[i] < runningLow) runningLow = path[i];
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
