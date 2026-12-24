/**
 * Authoritative server-anchored monotonic UTC clock.
 *
 * Uses NTP-style best-RTT sampling against /api/time and anchors time advancement
 * to performance.now() so incorrect device clocks, timezones, or mid-session
 * system clock changes can never desync candlestick charts or live prices.
 */

const hasPerformance =
  typeof performance !== 'undefined' && typeof performance.now === 'function';

let serverAnchorMs = Date.now();
let perfAnchorMs = hasPerformance ? performance.now() : 0;
let synced = false;
let lastKnownOffsetMs = 0;
let activeSyncPromise: Promise<ServerClockSyncResult> | null = null;

type SyncListener = (serverNowMs: number, offsetMs: number, isInitialSync: boolean) => void;
const listeners = new Set<SyncListener>();

export interface ServerClockSyncResult {
  synced: boolean;
  offsetMs: number;
  rttMs: number;
}

export function getSyncedUtcNow(): number {
  if (!synced || !hasPerformance) {
    return Date.now() + (synced ? lastKnownOffsetMs : 0);
  }
  return Math.round(serverAnchorMs + (performance.now() - perfAnchorMs));
}

export function getServerClockOffsetMs(): number {
  return getSyncedUtcNow() - Date.now();
}

export function isServerClockSynced(): boolean {
  return synced;
}

export function onServerClockSync(listener: SyncListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

async function fetchTimeSample(): Promise<{
  estimatedServerMs: number;
  capturedPerfMs: number;
  rttMs: number;
  offsetMs: number;
} | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const t0Perf = hasPerformance ? performance.now() : 0;
    const t0Wall = Date.now();
    const res = await fetch(`/api/time?_=${t0Wall}`, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const t1Perf = hasPerformance ? performance.now() : 0;
    const t1Wall = Date.now();
    const data = (await res.json()) as { serverUtcMs?: unknown };
    const serverUtcMs = Number(data?.serverUtcMs);
    if (!Number.isFinite(serverUtcMs) || serverUtcMs < 1_700_000_000_000) {
      return null;
    }

    const rttMs = hasPerformance ? Math.max(0, t1Perf - t0Perf) : Math.max(0, t1Wall - t0Wall);
    const estimatedServerMs = serverUtcMs + rttMs / 2;
    const offsetMs = Math.round(estimatedServerMs - t1Wall);
    return {
      estimatedServerMs,
      capturedPerfMs: t1Perf,
      rttMs,
      offsetMs,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function syncServerUtcClock(sampleCount = 3): Promise<ServerClockSyncResult> {
  if (activeSyncPromise) return activeSyncPromise;

  const count = Math.max(1, Math.min(5, Math.floor(sampleCount)));
  activeSyncPromise = (async () => {
    try {
      let bestSample: {
        estimatedServerMs: number;
        capturedPerfMs: number;
        rttMs: number;
        offsetMs: number;
      } | null = null;

      for (let i = 0; i < count; i++) {
        const sample = await fetchTimeSample();
        if (sample && (!bestSample || sample.rttMs < bestSample.rttMs)) {
          bestSample = sample;
        }
        // Short pause between samples so transient jitter clears
        if (i < count - 1) {
          await new Promise((r) => setTimeout(r, 80));
        }
      }

      if (!bestSample) {
        return {
          synced,
          offsetMs: getServerClockOffsetMs(),
          rttMs: -1,
        };
      }

      const wasInitial = !synced;
      const previousOffsetMs = synced ? getServerClockOffsetMs() : 0;
      const offsetDelta = Math.abs(bestSample.offsetMs - previousOffsetMs);

      serverAnchorMs = bestSample.estimatedServerMs;
      perfAnchorMs = bestSample.capturedPerfMs;
      lastKnownOffsetMs = bestSample.offsetMs;
      synced = true;

      if (wasInitial || offsetDelta > 80) {
        const nowMs = getSyncedUtcNow();
        listeners.forEach((cb) => {
          try {
            cb(nowMs, bestSample!.offsetMs, wasInitial);
          } catch {
            // Listener errors must never break clock sync
          }
        });
      }

      return {
        synced: true,
        offsetMs: bestSample.offsetMs,
        rttMs: Math.round(bestSample.rttMs),
      };
    } finally {
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}
