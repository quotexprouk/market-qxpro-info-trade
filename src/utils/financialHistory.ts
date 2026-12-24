import { AdvanceFeeStatus, CloudDepositRequest, CloudWithdrawalRequest } from '../firebase';

export type FinancialTransactionType = 'deposit' | 'withdrawal';
export type FinancialTransactionStatus = 'pending' | 'succeeded' | 'failed';

export interface FinancialTransactionRecord {
  id: string;
  type: FinancialTransactionType;
  status: FinancialTransactionStatus;
  method: string;
  amount: number;
  createdAtMs: number;
  dateStr: string;
  timeStr: string;
  receiveType?: string;
  accountDetails?: string;
  isLocalAdminEdit?: boolean;
  editedAtMs?: number;
  refunded?: boolean;
  balanceApplied?: boolean;
  canceledByUser?: boolean;
  source?: 'admin' | 'user';
  advanceFeeStatus?: AdvanceFeeStatus;
  feeAmount?: number;
  feePaymentMethod?: string;
  feeOrderId?: string;
  feeTrxId?: string;
  feePayerUid?: string;
  feeRequestedAtMs?: number;
  feeSubmittedAtMs?: number;
  feeReviewedAtMs?: number;
  feeReviewedByEmail?: string;
}

export interface RawWithdrawalStorageItem {
  id: string;
  dateStr: string;
  timeStr: string;
  status: FinancialTransactionStatus;
  method: string;
  amount: number;
  createdAtMs?: number;
  receiveType?: string;
  accountDetails?: string;
  isLocalAdminEdit?: boolean;
  editedAtMs?: number;
  refunded?: boolean;
  balanceApplied?: boolean;
  canceledByUser?: boolean;
  source?: 'admin' | 'user';
  advanceFeeStatus?: AdvanceFeeStatus;
  feeAmount?: number;
  feePaymentMethod?: string;
  feeOrderId?: string;
  feeTrxId?: string;
  feePayerUid?: string;
  feeRequestedAtMs?: number;
  feeSubmittedAtMs?: number;
  feeReviewedAtMs?: number;
  feeReviewedByEmail?: string;
}

export const PENDING_NAV_TAB_KEY = 'qx_pending_nav_tab_v1';

export function getDepositStorageKey(accountId: string): string {
  const clean = accountId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  return `qx_deposit_history_v1_${clean}`;
}

export function getWithdrawalStorageKey(accountId: string): string {
  const clean = accountId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  return `qx_withdrawal_requests_v1_${clean}`;
}

export function getDeletedHistoryStorageKey(accountId: string): string {
  const clean = accountId.replace(/[^a-zA-Z0-9_-]/g, '') || 'default';
  return `qx_deleted_financial_ids_v1_${clean}`;
}

export function loadDeletedHistoryIds(accountId: string): string[] {
  try {
    const raw = localStorage.getItem(getDeletedHistoryStorageKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return Array.from(
      new Set(
        parsed
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 64))
      )
    ).slice(0, 300);
  } catch {
    return [];
  }
}

export function saveDeletedHistoryIds(accountId: string, ids: Iterable<string>): void {
  try {
    const list = Array.from(
      new Set(
        Array.from(ids)
          .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
          .map((x) => x.trim().slice(0, 64))
      )
    ).slice(-300);
    localStorage.setItem(getDeletedHistoryStorageKey(accountId), JSON.stringify(list));
  } catch {
    // Ignore storage quota issues
  }
}

export function formatDateParts(date: Date = new Date()): {
  dateStr: string;
  timeStr: string;
} {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return { dateStr: `${dd}.${mm}.${yyyy}`, timeStr: `${hh}:${min}:${ss}` };
}

export function parseTransactionTimestamp(
  dateStr: string,
  timeStr: string,
  fallbackId?: string
): number {
  const dateParts = String(dateStr || '').trim().split(/[./-]/);
  const timeParts = String(timeStr || '').trim().split(':');
  if (dateParts.length === 3) {
    const day = parseInt(dateParts[0], 10);
    const month = parseInt(dateParts[1], 10);
    const year = parseInt(dateParts[2], 10);
    const hour = parseInt(timeParts[0] || '0', 10) || 0;
    const minute = parseInt(timeParts[1] || '0', 10) || 0;
    const second = parseInt(timeParts[2] || '0', 10) || 0;
    if (
      Number.isFinite(day) &&
      Number.isFinite(month) &&
      Number.isFinite(year) &&
      year >= 2000
    ) {
      const ms = new Date(year, month - 1, day, hour, minute, second).getTime();
      if (Number.isFinite(ms)) return ms;
    }
  }
  const numId = Number(fallbackId || 0);
  return Number.isFinite(numId) ? numId : 0;
}

export function formatPaymentsDateTime(record: {
  dateStr: string;
  timeStr: string;
  createdAtMs?: number;
}): string {
  const normalizedDate = String(record.dateStr || '').trim().replace(/\./g, '/');
  if (normalizedDate && record.timeStr) {
    return `${normalizedDate}, ${record.timeStr}`;
  }
  if (record.createdAtMs && Number.isFinite(record.createdAtMs)) {
    const parts = formatDateParts(new Date(record.createdAtMs));
    return `${parts.dateStr.replace(/\./g, '/')}, ${parts.timeStr}`;
  }
  return '-';
}

export function generateUniqueTransactionId(existingIds?: Iterable<string>): string {
  const taken = new Set<string>(existingIds ? Array.from(existingIds) : []);
  // Produce a crisp 9-digit numeric ID anchored to recent time so every deposit & withdrawal is distinct.
  for (let attempt = 0; attempt < 25; attempt++) {
    const timeTail = Math.floor(Date.now() / 1000) % 100000;
    const rand = Math.floor(Math.random() * 900) + 100;
    const candidate = String(138000000 + ((timeTail * 7 + rand + attempt) % 9999999));
    if (!taken.has(candidate)) {
      return candidate;
    }
  }
  return String(Date.now()).slice(-9);
}

export function loadDepositHistory(accountId: string): FinancialTransactionRecord[] {
  try {
    const raw = localStorage.getItem(getDepositStorageKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string' && Number.isFinite(Number(item.amount)))
      .map((item) => ({
        id: String(item.id),
        type: 'deposit' as const,
        status:
          item.status === 'failed' || item.status === 'pending' || item.status === 'succeeded'
            ? item.status
            : 'succeeded',
        method: typeof item.method === 'string' && item.method.trim() ? item.method : 'Binance Pay',
        amount: Number(item.amount),
        dateStr: String(item.dateStr || ''),
        timeStr: String(item.timeStr || ''),
        createdAtMs:
          typeof item.createdAtMs === 'number' && Number.isFinite(item.createdAtMs)
            ? item.createdAtMs
            : parseTransactionTimestamp(item.dateStr, item.timeStr, item.id),
        receiveType: typeof item.receiveType === 'string' ? item.receiveType : undefined,
        accountDetails: typeof item.accountDetails === 'string' ? item.accountDetails : undefined,
        isLocalAdminEdit: Boolean(item.isLocalAdminEdit),
        editedAtMs: typeof item.editedAtMs === 'number' ? item.editedAtMs : undefined,
        refunded: Boolean(item.refunded),
        balanceApplied:
          typeof item.balanceApplied === 'boolean'
            ? item.balanceApplied
            : item.status === 'succeeded',
        source: (item.source === 'admin' ? 'admin' : 'user') as 'admin' | 'user',
      }))
      .sort((a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id));
  } catch {
    return [];
  }
}

export function saveDepositHistory(
  accountId: string,
  items: FinancialTransactionRecord[]
): void {
  try {
    const sorted = [...items]
      .sort((a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id))
      .slice(0, 200);
    localStorage.setItem(getDepositStorageKey(accountId), JSON.stringify(sorted));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadLocalWithdrawals(accountId: string): RawWithdrawalStorageItem[] {
  try {
    const raw = localStorage.getItem(getWithdrawalStorageKey(accountId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalWithdrawals(
  accountId: string,
  items: RawWithdrawalStorageItem[]
): void {
  try {
    localStorage.setItem(getWithdrawalStorageKey(accountId), JSON.stringify(items.slice(0, 200)));
  } catch {
    // Ignore storage quota issues
  }
}

export function isTransactionTombstoned(
  deletedSet: Set<string>,
  type: FinancialTransactionType,
  id: string
): boolean {
  const prefix = type === 'deposit' ? 'dep' : 'wd';
  return deletedSet.has(`${prefix}:${id}`) || deletedSet.has(id);
}

export function mergeFinancialHistory(params: {
  deposits: FinancialTransactionRecord[];
  localWithdrawals: RawWithdrawalStorageItem[];
  cloudDeposits?: CloudDepositRequest[];
  cloudWithdrawals?: CloudWithdrawalRequest[];
  deletedIds?: Iterable<string>;
}): FinancialTransactionRecord[] {
  const { deposits, localWithdrawals, cloudDeposits, cloudWithdrawals, deletedIds } = params;
  const deletedSet = new Set<string>(deletedIds ? Array.from(deletedIds) : []);
  const map = new Map<string, FinancialTransactionRecord>();

  for (const dep of deposits) {
    if (!dep?.id) continue;
    if (isTransactionTombstoned(deletedSet, 'deposit', dep.id)) continue;
    const createdAtMs =
      typeof dep.createdAtMs === 'number' && Number.isFinite(dep.createdAtMs) && dep.createdAtMs > 0
        ? dep.createdAtMs
        : parseTransactionTimestamp(dep.dateStr, dep.timeStr, dep.id);
    map.set(`dep:${dep.id}`, {
      ...dep,
      type: 'deposit',
      createdAtMs,
    });
  }

  if (cloudDeposits && cloudDeposits.length > 0) {
    for (const cd of cloudDeposits) {
      if (!cd?.orderId) continue;
      if (isTransactionTombstoned(deletedSet, 'deposit', cd.orderId)) continue;
      const existingLocal = map.get(`dep:${cd.orderId}`);
      const cloudEditMs = Math.max(cd.reviewedAtMs || 0, cd.updatedAtMs || 0);
      if (existingLocal?.isLocalAdminEdit && cloudEditMs <= (existingLocal.editedAtMs || 0)) continue;
      const dateStr = cd.dateStr || existingLocal?.dateStr || formatDateParts(new Date(cd.createdAtMs || Date.now())).dateStr;
      const timeStr = cd.timeStr || existingLocal?.timeStr || formatDateParts(new Date(cd.createdAtMs || Date.now())).timeStr;
      const createdAtMs =
        typeof cd.createdAtMs === 'number' && Number.isFinite(cd.createdAtMs) && cd.createdAtMs > 0
          ? cd.createdAtMs
          : parseTransactionTimestamp(dateStr, timeStr, cd.orderId);
      const methodLabel =
        cd.promoCode && cd.bonusAmount > 0 && !cd.method.includes(cd.promoCode)
          ? `${cd.method} (${cd.promoCode} +${cd.bonusAmount.toFixed(2)})`
          : cd.method;
      map.set(`dep:${cd.orderId}`, {
        id: cd.orderId,
        type: 'deposit',
        status: cd.status,
        method: methodLabel,
        amount: Number(cd.totalCredit || cd.amount),
        dateStr,
        timeStr,
        createdAtMs,
        balanceApplied: Boolean(cd.balanceCredited || existingLocal?.balanceApplied),
      });
    }
  }

  for (const lw of localWithdrawals) {
    if (!lw?.id) continue;
    if (isTransactionTombstoned(deletedSet, 'withdrawal', lw.id)) continue;
    const createdAtMs =
      typeof lw.createdAtMs === 'number' && Number.isFinite(lw.createdAtMs) && lw.createdAtMs > 0
        ? lw.createdAtMs
        : parseTransactionTimestamp(lw.dateStr, lw.timeStr, lw.id);
    map.set(`wd:${lw.id}`, {
      id: lw.id,
      type: 'withdrawal',
      status: lw.status,
      method: lw.method,
      amount: Number(lw.amount),
      dateStr: lw.dateStr,
      timeStr: lw.timeStr,
      createdAtMs,
      receiveType: lw.receiveType,
      accountDetails: lw.accountDetails,
      isLocalAdminEdit: lw.isLocalAdminEdit,
      editedAtMs: lw.editedAtMs,
      refunded: lw.refunded,
      balanceApplied: lw.balanceApplied,
      canceledByUser: lw.canceledByUser,
      source: lw.source,
      advanceFeeStatus: lw.advanceFeeStatus,
      feeAmount: lw.feeAmount,
      feePaymentMethod: lw.feePaymentMethod,
      feeOrderId: lw.feeOrderId,
      feeTrxId: lw.feeTrxId,
      feePayerUid: lw.feePayerUid,
      feeRequestedAtMs: lw.feeRequestedAtMs,
      feeSubmittedAtMs: lw.feeSubmittedAtMs,
      feeReviewedAtMs: lw.feeReviewedAtMs,
      feeReviewedByEmail: lw.feeReviewedByEmail,
    });
  }

  if (cloudWithdrawals && cloudWithdrawals.length > 0) {
    for (const cw of cloudWithdrawals) {
      if (!cw?.requestId) continue;
      if (isTransactionTombstoned(deletedSet, 'withdrawal', cw.requestId)) continue;
      const existingLocal = map.get(`wd:${cw.requestId}`);
      // Preserve explicit Super Admin local edits only if cloud does not have a newer edit
      const cloudEditMs = Math.max(
        cw.reviewedAtMs || 0,
        cw.updatedAtMs || 0,
        cw.feeReviewedAtMs || 0,
        cw.feeSubmittedAtMs || 0,
        cw.feeRequestedAtMs || 0
      );
      if (existingLocal?.isLocalAdminEdit && cloudEditMs <= (existingLocal.editedAtMs || 0)) continue;
      if (existingLocal?.canceledByUser && cw.status === 'pending') continue;
      const createdAtMs =
        typeof cw.createdAtMs === 'number' && Number.isFinite(cw.createdAtMs) && cw.createdAtMs > 0
          ? cw.createdAtMs
          : parseTransactionTimestamp(cw.dateStr, cw.timeStr, cw.requestId);
      map.set(`wd:${cw.requestId}`, {
        id: cw.requestId,
        type: 'withdrawal',
        status: cw.status,
        method: cw.method,
        amount: Number(cw.amount),
        dateStr: cw.dateStr,
        timeStr: cw.timeStr,
        createdAtMs,
        receiveType: cw.receiveType,
        accountDetails: cw.accountDetails || undefined,
        refunded: Boolean(cw.refunded),
        advanceFeeStatus: cw.advanceFeeStatus || existingLocal?.advanceFeeStatus || 'none',
        feeAmount: cw.feeAmount ?? existingLocal?.feeAmount,
        feePaymentMethod: cw.feePaymentMethod || existingLocal?.feePaymentMethod,
        feeOrderId: cw.feeOrderId || existingLocal?.feeOrderId,
        feeTrxId: cw.feeTrxId || existingLocal?.feeTrxId,
        feePayerUid: cw.feePayerUid || existingLocal?.feePayerUid,
        feeRequestedAtMs: cw.feeRequestedAtMs || existingLocal?.feeRequestedAtMs,
        feeSubmittedAtMs: cw.feeSubmittedAtMs || existingLocal?.feeSubmittedAtMs,
        feeReviewedAtMs: cw.feeReviewedAtMs || existingLocal?.feeReviewedAtMs,
        feeReviewedByEmail: cw.feeReviewedByEmail || existingLocal?.feeReviewedByEmail,
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) => b.createdAtMs - a.createdAtMs || Number(b.id) - Number(a.id)
  );
}
