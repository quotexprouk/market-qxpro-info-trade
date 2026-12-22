export type DemoLicenseDurationKey = '15m' | '30m' | '1h' | '2h' | '3h' | '6h' | '9h' | '12h';

export interface DemoLicenseDurationOption {
  key: DemoLicenseDurationKey;
  labelEn: string;
  labelBn: string;
  durationMs: number;
  tag: string;
}

export const DEMO_LICENSE_DURATION_OPTIONS: DemoLicenseDurationOption[] = [
  { key: '15m', labelEn: '15 Minutes', labelBn: '১৫ মিনিট', durationMs: 15 * 60_000, tag: '15M' },
  { key: '30m', labelEn: '30 Minutes', labelBn: '৩০ মিনিট', durationMs: 30 * 60_000, tag: '30M' },
  { key: '1h', labelEn: '1 Hour', labelBn: '১ ঘণ্টা', durationMs: 1 * 3600_000, tag: '1H' },
  { key: '2h', labelEn: '2 Hours', labelBn: '২ ঘণ্টা', durationMs: 2 * 3600_000, tag: '2H' },
  { key: '3h', labelEn: '3 Hours', labelBn: '৩ ঘণ্টা', durationMs: 3 * 3600_000, tag: '3H' },
  { key: '6h', labelEn: '6 Hours', labelBn: '৬ ঘণ্টা', durationMs: 6 * 3600_000, tag: '6H' },
  { key: '9h', labelEn: '9 Hours', labelBn: '৯ ঘণ্টা', durationMs: 9 * 3600_000, tag: '9H' },
  { key: '12h', labelEn: '12 Hours', labelBn: '১২ ঘণ্টা', durationMs: 12 * 3600_000, tag: '12H' },
];

export interface DemoIndicatorLicense {
  key: string;
  durationKey: DemoLicenseDurationKey;
  durationLabel: string;
  durationMs: number;
  createdAtMs: number;
  activatedAtMs: number | null;
  expiresAtMs: number | null;
  note?: string;
}

export interface VipIndicatorsSession {
  verified: true;
  mode: 'permanent' | 'demo' | 'admin';
  licenseKey: string;
  email?: string;
  verifiedAt: number;
  expiresAtMs?: number;
  durationLabel?: string;
}

export const VIP_DEMO_LICENSES_STORAGE_KEY = 'qx_vip_ind_demo_licenses_v1';
export const VIP_INDICATORS_SESSION_KEY = 'qx_vip_indicators_verified_v1';

const KEY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function randomToken(len: number): string {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += KEY_CHARS[Math.floor(Math.random() * KEY_CHARS.length)];
  }
  return out;
}

export function loadDemoIndicatorLicenses(): DemoIndicatorLicense[] {
  try {
    const raw = localStorage.getItem(VIP_DEMO_LICENSES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (x): x is DemoIndicatorLicense =>
        Boolean(x) && typeof x.key === 'string' && typeof x.durationMs === 'number'
    );
  } catch {
    return [];
  }
}

export function saveDemoIndicatorLicenses(list: DemoIndicatorLicense[]): void {
  try {
    localStorage.setItem(VIP_DEMO_LICENSES_STORAGE_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage error
  }
}

export function createDemoIndicatorLicense(
  durationKey: DemoLicenseDurationKey,
  note?: string
): DemoIndicatorLicense {
  const opt =
    DEMO_LICENSE_DURATION_OPTIONS.find((o) => o.key === durationKey) ??
    DEMO_LICENSE_DURATION_OPTIONS[2];
  const existing = loadDemoIndicatorLicenses();
  let key = `DEMO-${opt.tag}-${randomToken(6)}`;
  let guard = 0;
  while (existing.some((l) => l.key === key) && guard < 10) {
    key = `DEMO-${opt.tag}-${randomToken(6)}`;
    guard++;
  }
  const entry: DemoIndicatorLicense = {
    key,
    durationKey: opt.key,
    durationLabel: opt.labelEn,
    durationMs: opt.durationMs,
    createdAtMs: Date.now(),
    activatedAtMs: null,
    expiresAtMs: null,
    note: note?.trim() || undefined,
  };
  saveDemoIndicatorLicenses([entry, ...existing]);
  return entry;
}

export function deleteDemoIndicatorLicense(key: string): DemoIndicatorLicense[] {
  const cleaned = key.trim().toUpperCase();
  const next = loadDemoIndicatorLicenses().filter((l) => l.key.toUpperCase() !== cleaned);
  saveDemoIndicatorLicenses(next);
  return next;
}

export function activateOrCheckDemoLicense(
  rawKey: string,
  nowMs = Date.now()
):
  | { ok: true; license: DemoIndicatorLicense; session: VipIndicatorsSession }
  | { ok: false; error: string } {
  const cleaned = rawKey.trim().toUpperCase();
  if (!cleaned) {
    return { ok: false, error: 'Please enter a demo license key.' };
  }
  const list = loadDemoIndicatorLicenses();
  const idx = list.findIndex((l) => l.key.toUpperCase() === cleaned);
  if (idx === -1) {
    return {
      ok: false,
      error:
        'Invalid demo license key. Generate a timed demo license from VIP ACCESS to practice.',
    };
  }
  const target = list[idx];
  if (target.expiresAtMs !== null && nowMs >= target.expiresAtMs) {
    return {
      ok: false,
      error: 'This demo license has expired. Request a new demo license to continue practicing.',
    };
  }

  let updated = target;
  if (target.activatedAtMs === null || target.expiresAtMs === null) {
    updated = {
      ...target,
      activatedAtMs: nowMs,
      expiresAtMs: nowMs + target.durationMs,
    };
    const nextList = [...list];
    nextList[idx] = updated;
    saveDemoIndicatorLicenses(nextList);
  }

  const session: VipIndicatorsSession = {
    verified: true,
    mode: 'demo',
    licenseKey: updated.key,
    verifiedAt: nowMs,
    expiresAtMs: updated.expiresAtMs!,
    durationLabel: updated.durationLabel,
  };
  return { ok: true, license: updated, session };
}

export function loadVipIndicatorsSession(nowMs = Date.now()): VipIndicatorsSession | null {
  try {
    const raw = localStorage.getItem(VIP_INDICATORS_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<VipIndicatorsSession>;
    if (!parsed || !parsed.verified || !parsed.licenseKey) return null;
    if (parsed.mode === 'demo') {
      if (typeof parsed.expiresAtMs !== 'number' || nowMs >= parsed.expiresAtMs) {
        localStorage.removeItem(VIP_INDICATORS_SESSION_KEY);
        return null;
      }
      return {
        verified: true,
        mode: 'demo',
        licenseKey: parsed.licenseKey,
        verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : nowMs,
        expiresAtMs: parsed.expiresAtMs,
        durationLabel: parsed.durationLabel,
      };
    }
    if (parsed.mode === 'admin') {
      return {
        verified: true,
        mode: 'admin',
        licenseKey: parsed.licenseKey,
        email: typeof parsed.email === 'string' ? parsed.email : undefined,
        verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : nowMs,
      };
    }
    // Existing saved permanent sessions keep working seamlessly
    return {
      verified: true,
      mode: 'permanent',
      licenseKey: parsed.licenseKey,
      email: typeof parsed.email === 'string' ? parsed.email : undefined,
      verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : nowMs,
    };
  } catch {
    return null;
  }
}

export function saveVipIndicatorsSession(session: VipIndicatorsSession): void {
  try {
    localStorage.setItem(VIP_INDICATORS_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage error
  }
}

export function clearVipIndicatorsSession(): void {
  try {
    localStorage.removeItem(VIP_INDICATORS_SESSION_KEY);
  } catch {
    // Ignore storage error
  }
}

export function formatRemainingDuration(ms: number): string {
  const safeSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(safeSec / 3600);
  const m = Math.floor((safeSec % 3600) / 60);
  const s = safeSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
