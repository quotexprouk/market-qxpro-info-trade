import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpFromLine,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  Copy,
  Edit3,
  History,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  User,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { CurrencyCode, ManagedUserRecord } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import {
  CloudWithdrawalRequest,
  SuperAdminEditWithdrawalInput,
  WithdrawalRequestStatus,
} from '../firebase';
import {
  CRYPTO_DEPOSIT_METHODS,
  DepositPaymentMethod,
  EPAY_DEPOSIT_METHODS,
  POPULAR_DEPOSIT_METHODS,
} from '../data/depositMethods';
import { parseTransactionTimestamp } from '../utils/financialHistory';
import { calculateWithdrawalFee } from '../utils/withdrawalFee';
import { WithdrawalFeeBadge } from './WithdrawalFeeBadge';

const PAYMENT_ICON_MAP: Record<string, { src: string; wide?: boolean }> = {
  'binance-pay': { src: '/assets/icons/payments/binance_pay.png' },
  'bybit-pay': { src: '/assets/icons/payments/bybit_pay.png' },
  bkash: { src: '/assets/icons/payments/bkash.png' },
  nagad: { src: '/assets/icons/payments/nagad.png' },
  'usdt-trc20': { src: '/assets/icons/payments/usdt_trc20.png', wide: true },
  'usdt-erc20': { src: '/assets/icons/payments/usdt_erc20.png', wide: true },
  'usdt-bep20': { src: '/assets/icons/payments/usdt_bep20.png', wide: true },
  'usdt-polygon': { src: '/assets/icons/payments/usdt_polygon.png', wide: true },
  'usdc-erc20': { src: '/assets/icons/payments/usdc_erc20.png', wide: true },
  btc: { src: '/assets/icons/payments/btc.png' },
  eth: { src: '/assets/icons/payments/eth.png' },
  ltc: { src: '/assets/icons/payments/ltc.png' },
  bch: { src: '/assets/icons/payments/bch.png' },
  trx: { src: '/assets/icons/payments/trx.png' },
};

function buildUniquePaymentMethods(): DepositPaymentMethod[] {
  const seen = new Set<string>();
  const out: DepositPaymentMethod[] = [];
  for (const m of [
    ...POPULAR_DEPOSIT_METHODS,
    ...EPAY_DEPOSIT_METHODS,
    ...CRYPTO_DEPOSIT_METHODS,
  ]) {
    const key = m.name.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(m);
  }
  return out;
}

const ALL_PAYMENT_METHODS = buildUniquePaymentMethods();

const RECEIVE_TYPE_SUGGESTIONS = [
  'Binance account ID',
  'Binance account email',
  'TRC-20 Wallet Address',
  'ERC-20 Wallet Address',
  'BEP-20 Wallet Address',
  'Wallet Address',
  'Personal Number',
  'Bybit UID',
  'Account Email',
];

type WithdrawalSubTab =
  | null
  | 'allUsers'
  | 'pending'
  | 'failed'
  | 'succeeded'
  | 'recent'
  | 'edit';

interface WithdrawalUserSummary {
  key: string;
  accountUid: string;
  ownerUid?: string;
  email: string;
  nickname: string;
  firstName: string;
  lastName: string;
  fullName: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  avatarUrl?: string;
  isOnline: boolean;
  isCloudSynced: boolean;
  requests: CloudWithdrawalRequest[];
  pendingCount: number;
  succeededCount: number;
  failedCount: number;
  pendingTotal: number;
  succeededTotal: number;
  failedTotal: number;
  latestRequestAtMs: number;
}

export interface WithdrawalServiceOverlayProps {
  open: boolean;
  isCloudAdminConnected: boolean;
  cloudAuthEmail: string | null;
  managedUsers: ManagedUserRecord[];
  withdrawalRequests: CloudWithdrawalRequest[];
  rulesPending?: boolean;
  onClose: () => void;
  onConnectCloudAdmin?: () => Promise<boolean>;
  onReviewWithdrawal: (
    request: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    options?: { adminNote?: string; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onEditWithdrawal: (
    input: SuperAdminEditWithdrawalInput
  ) => Promise<{ ok: boolean; message: string }>;
}

function formatMoney(amount: number, currency: string): string {
  const sym = getCurrencyConfig(currency as CurrencyCode)?.symbol || '$';
  return `${sym}${Number(amount || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatReviewedTime(ms?: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function statusMeta(status: WithdrawalRequestStatus): {
  label: string;
  className: string;
  dotColor: string;
} {
  if (status === 'succeeded') {
    return {
      label: 'Succeeded',
      className: 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]',
      dotColor: 'bg-[#2CE07F]',
    };
  }
  if (status === 'failed') {
    return {
      label: 'Failed',
      className: 'bg-[#EC5543]/18 border-[#EC5543]/50 text-[#FF8C82]',
      dotColor: 'bg-[#FF6F61]',
    };
  }
  return {
    label: 'Pending',
    className: 'bg-[#F5A623]/18 border-[#F5A623]/50 text-[#FFC470]',
    dotColor: 'bg-[#F5A623]',
  };
}

function PaymentMethodIcon({ methodId, methodName }: { methodId: string; methodName: string }) {
  const info = PAYMENT_ICON_MAP[methodId];
  if (info) {
    return (
      <div className="w-[36px] h-[36px] rounded-[7px] bg-[#131722] border border-[#2C3348] flex items-center justify-center shrink-0 overflow-hidden p-1">
        <img
          src={info.src}
          alt={methodName}
          className={info.wide ? 'w-full h-auto max-h-[22px] object-contain' : 'w-[24px] h-[24px] object-contain'}
        />
      </div>
    );
  }
  return (
    <div className="w-[36px] h-[36px] rounded-[7px] bg-[#131722] border border-[#2C3348] flex items-center justify-center shrink-0">
      <ArrowUpFromLine className="w-4 h-4 text-[#0095FF]" />
    </div>
  );
}

const MODAL_TRANSITION = { duration: 0.2, ease: 'easeOut' as const };

export const WithdrawalServiceOverlay: React.FC<WithdrawalServiceOverlayProps> = ({
  open,
  isCloudAdminConnected,
  cloudAuthEmail,
  managedUsers,
  withdrawalRequests,
  rulesPending = false,
  onClose,
  onConnectCloudAdmin,
  onReviewWithdrawal,
  onEditWithdrawal,
}) => {
  const [activeTab, setActiveTab] = useState<WithdrawalSubTab>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedUserKey, setExpandedUserKey] = useState<string | null>(null);
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);
  const [inspectedUserKey, setInspectedUserKey] = useState<string | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingReqId, setSavingReqId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectingCloud, setConnectingCloud] = useState(false);

  // Edit withdrawal modal states
  const [editingReq, setEditingReq] = useState<CloudWithdrawalRequest | null>(null);
  const [editDateStr, setEditDateStr] = useState('');
  const [editTimeStr, setEditTimeStr] = useState('');
  const [editMethod, setEditMethod] = useState('Binance Pay');
  const [editMethodId, setEditMethodId] = useState('binance-pay');
  const [editReceiveType, setEditReceiveType] = useState('');
  const [editAccountDetails, setEditAccountDetails] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editStatus, setEditStatus] = useState<WithdrawalRequestStatus>('pending');
  const [editAdminNote, setEditAdminNote] = useState('');
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab(null);
    setSearchQuery('');
    setExpandedUserKey(null);
    setExpandedReqId(null);
    setInspectedUserKey(null);
    setEditingReq(null);
    setFeedback(null);
  }, [open]);

  useEffect(() => {
    setSearchQuery('');
    setExpandedUserKey(null);
    setExpandedReqId(null);
    setFeedback(null);
  }, [activeTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingReq) {
        setEditingReq(null);
      } else if (inspectedUserKey) {
        setInspectedUserKey(null);
      } else if (activeTab) {
        setActiveTab(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, editingReq, inspectedUserKey, activeTab, onClose]);

  const sortedRequests = useMemo(
    () =>
      [...withdrawalRequests].sort(
        (a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)
      ),
    [withdrawalRequests]
  );

  // Build user summaries strictly for users who have at least 1 withdrawal
  const withdrawalUsers = useMemo<WithdrawalUserSummary[]>(() => {
    const userByUid = new Map<string, ManagedUserRecord>();
    const userByOwnerUid = new Map<string, ManagedUserRecord>();
    const userByEmail = new Map<string, ManagedUserRecord>();

    for (const u of managedUsers) {
      if (u.uid) userByUid.set(u.uid, u);
      if (u.cloudOwnerUid) userByOwnerUid.set(u.cloudOwnerUid, u);
      if (u.email) userByEmail.set(u.email.trim().toLowerCase(), u);
    }

    const grouped = new Map<string, WithdrawalUserSummary>();

    for (const req of sortedRequests) {
      const matched =
        userByUid.get(req.accountUid) ||
        (req.ownerUid ? userByOwnerUid.get(req.ownerUid) : undefined) ||
        (req.userEmail ? userByEmail.get(req.userEmail.trim().toLowerCase()) : undefined);

      const groupKey = matched?.uid || req.accountUid || req.ownerUid || req.userEmail || req.requestId;
      let summary = grouped.get(groupKey);
      if (!summary) {
        const firstName = matched?.firstName || req.firstName || '';
        const lastName = matched?.lastName || req.lastName || '';
        const fullName = `${firstName} ${lastName}`.trim() || matched?.nickname || `#${req.accountUid}`;
        summary = {
          key: groupKey,
          accountUid: matched?.uid || req.accountUid || '-',
          ownerUid: matched?.cloudOwnerUid || req.ownerUid,
          email: matched?.email || req.userEmail || '-',
          nickname: matched?.nickname || fullName,
          firstName,
          lastName,
          fullName,
          country: matched?.country || 'Not set',
          currency: matched?.currency || req.currency || 'USD',
          liveBalance: matched?.liveBalance ?? 0,
          demoBalance: matched?.demoBalance ?? 0,
          avatarUrl: matched?.avatarUrl ?? undefined,
          isOnline: Boolean(matched?.isOnline && !matched?.isClosed),
          isCloudSynced: Boolean(matched?.isCloudSynced || req.ownerUid),
          requests: [],
          pendingCount: 0,
          succeededCount: 0,
          failedCount: 0,
          pendingTotal: 0,
          succeededTotal: 0,
          failedTotal: 0,
          latestRequestAtMs: 0,
        };
        grouped.set(groupKey, summary);
      }

      summary.requests.push(req);
      if (req.status === 'pending') {
        summary.pendingCount += 1;
        summary.pendingTotal += req.amount;
      } else if (req.status === 'succeeded') {
        summary.succeededCount += 1;
        summary.succeededTotal += req.amount;
      } else {
        summary.failedCount += 1;
        summary.failedTotal += req.amount;
      }
      if ((req.createdAtMs || 0) > summary.latestRequestAtMs) {
        summary.latestRequestAtMs = req.createdAtMs || 0;
      }
    }

    return Array.from(grouped.values()).sort(
      (a, b) => b.latestRequestAtMs - a.latestRequestAtMs
    );
  }, [managedUsers, sortedRequests]);

  const userSummaryByReq = useMemo(() => {
    const map = new Map<string, WithdrawalUserSummary>();
    for (const u of withdrawalUsers) {
      for (const r of u.requests) {
        map.set(r.requestId, u);
      }
    }
    return map;
  }, [withdrawalUsers]);

  const pendingRequests = useMemo(
    () => sortedRequests.filter((r) => r.status === 'pending'),
    [sortedRequests]
  );
  const failedRequests = useMemo(
    () => sortedRequests.filter((r) => r.status === 'failed'),
    [sortedRequests]
  );
  const succeededRequests = useMemo(
    () => sortedRequests.filter((r) => r.status === 'succeeded'),
    [sortedRequests]
  );
  const failedUsers = useMemo(
    () => withdrawalUsers.filter((u) => u.failedCount > 0),
    [withdrawalUsers]
  );

  const inspectedUser = useMemo(
    () => (inspectedUserKey ? withdrawalUsers.find((u) => u.key === inspectedUserKey) ?? null : null),
    [inspectedUserKey, withdrawalUsers]
  );

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const matchesReqSearch = (req: CloudWithdrawalRequest): boolean => {
    if (!normalizedSearch) return true;
    const u = userSummaryByReq.get(req.requestId);
    const haystack = [
      req.requestId,
      req.accountUid,
      req.userEmail,
      req.firstName,
      req.lastName,
      req.method,
      req.receiveType,
      req.accountDetails,
      req.status,
      req.dateStr,
      u?.nickname || '',
      u?.fullName || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  };

  const matchesUserSearch = (u: WithdrawalUserSummary): boolean => {
    if (!normalizedSearch) return true;
    const haystack = [u.accountUid, u.email, u.nickname, u.fullName, u.country]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedSearch);
  };

  const handleCopy = (id: string, text: string) => {
    if (!text) return;
    try {
      void navigator.clipboard?.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1500);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleReviewAction = async (
    req: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    refundLiveBalance = false
  ) => {
    setSavingReqId(req.requestId);
    setFeedback(null);
    try {
      const note = (noteDrafts[req.requestId] ?? req.adminNote ?? '').trim();
      const res = await onReviewWithdrawal(req, nextStatus, {
        adminNote: note,
        refundLiveBalance,
      });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setSavingReqId(null);
    }
  };

  const openEditModal = (req: CloudWithdrawalRequest) => {
    setEditingReq(req);
    setEditDateStr(req.dateStr || '');
    setEditTimeStr(req.timeStr || '');
    setEditMethod(req.method || 'Binance Pay');
    setEditMethodId(req.methodId || 'binance-pay');
    setEditReceiveType(req.receiveType || '');
    setEditAccountDetails(req.accountDetails || '');
    setEditAmount(String(req.amount ?? 0));
    setEditStatus(req.status);
    setEditAdminNote(req.adminNote || '');
    setEditError(null);
  };

  const handleMethodSelect = (methodName: string) => {
    setEditMethod(methodName);
    const found = ALL_PAYMENT_METHODS.find(
      (m) => m.name.toLowerCase() === methodName.toLowerCase()
    );
    if (found) {
      setEditMethodId(found.id);
    } else {
      setEditMethodId(
        methodName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 32) || 'custom'
      );
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReq) return;
    const parsedAmount = Number(editAmount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 10) {
      setEditError('Amount must be at least 10.');
      return;
    }
    const cleanDate = editDateStr.trim();
    const cleanTime = editTimeStr.trim();
    if (!cleanDate || cleanDate.length < 8) {
      setEditError('Please enter a valid date (DD.MM.YYYY).');
      return;
    }
    if (!cleanTime || cleanTime.length < 5) {
      setEditError('Please enter a valid time (HH:MM:SS).');
      return;
    }

    const computedMs =
      parseTransactionTimestamp(cleanDate, cleanTime, editingReq.requestId) ||
      editingReq.createdAtMs ||
      Date.now();

    setEditError(null);
    setEditSaving(true);
    try {
      const res = await onEditWithdrawal({
        requestId: editingReq.requestId,
        method: editMethod.trim() || 'Binance Pay',
        methodId: editMethodId || 'binance-pay',
        receiveType: editReceiveType.trim() || 'Account ID',
        accountDetails: editAccountDetails.trim(),
        amount: Number(parsedAmount.toFixed(2)),
        dateStr: cleanDate,
        timeStr: cleanTime,
        createdAtMs: computedMs,
        status: editStatus,
        adminNote: editAdminNote.trim(),
      });
      if (res.ok) {
        setFeedback({ ok: true, msg: res.message });
        setEditingReq(null);
      } else {
        setEditError(res.message);
      }
    } finally {
      setEditSaving(false);
    }
  };

  const handleConnectCloud = async () => {
    if (!onConnectCloudAdmin || connectingCloud) return;
    setConnectingCloud(true);
    try {
      await onConnectCloudAdmin();
    } finally {
      setConnectingCloud(false);
    }
  };

  const renderWithdrawalRow = (
    req: CloudWithdrawalRequest,
    opts?: {
      showReviewButtons?: boolean;
      showEditButton?: boolean;
      showInspectUser?: boolean;
      serialNo?: number;
    }
  ) => {
    const isExpanded = expandedReqId === req.requestId;
    const meta = statusMeta(req.status);
    const userInfo = userSummaryByReq.get(req.requestId);
    const isSaving = savingReqId === req.requestId;

    return (
      <div
        key={req.requestId}
        className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] overflow-hidden transition-colors hover:border-[#3A435E]"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() =>
            setExpandedReqId((prev) => (prev === req.requestId ? null : req.requestId))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedReqId((prev) => (prev === req.requestId ? null : req.requestId));
            }
          }}
          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {opts?.serialNo !== undefined && (
              <span className="w-[26px] h-[26px] rounded-[6px] bg-[#141824] border border-[#2B3247] text-[11px] font-mono-num font-extrabold text-[#9BA3BC] flex items-center justify-center shrink-0">
                {opts.serialNo}
              </span>
            )}
            <PaymentMethodIcon methodId={req.methodId} methodName={req.method} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13px] font-extrabold text-white truncate">
                  {req.firstName} {req.lastName}
                </span>
                <span className="text-[11px] font-mono-num text-[#8E96B0]">
                  #{req.requestId}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-[1px] rounded-[4px] border text-[10px] font-extrabold uppercase ${meta.className}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dotColor}`} />
                  {meta.label}
                </span>
                {req.refunded && (
                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/15 border border-[#0095FF]/40 text-[#66C2FF] text-[10px] font-extrabold uppercase">
                    Refunded
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8E96B0] mt-1">
                <span className="truncate">{req.userEmail}</span>
                <span className="font-mono-num">UID: {req.accountUid}</span>
                <span>{req.method}</span>
                <span className="font-mono-num">
                  {req.dateStr} {req.timeStr}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <div className="flex flex-col items-start sm:items-end">
              <div className="text-[14px] font-extrabold font-mono-num text-white">
                {formatMoney(req.amount, req.currency)}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 justify-end">
                <WithdrawalFeeBadge
                  amount={req.amount}
                  currencySymbol={getCurrencyConfig(req.currency as CurrencyCode)?.symbol || '$'}
                  align="right"
                />
              </div>
              <div className="text-[10px] font-mono-num text-[#2CE07F] mt-0.5">
                Net: {formatMoney(calculateWithdrawalFee(req.amount).netReceiveAmount, req.currency)}
              </div>
              {userInfo && (
                <div className="text-[10px] font-mono-num text-[#8E96B0]">
                  Live: {formatMoney(userInfo.liveBalance, userInfo.currency)}
                </div>
              )}
            </div>

            {opts?.showEditButton && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditModal(req);
                }}
                className="h-[34px] px-3 rounded-[6px] bg-[#16263A] hover:bg-[#1E3450] border border-[#0095FF]/55 text-[#5CC2FF] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            )}

            <div className="w-7 h-7 rounded-[6px] bg-[#141824] border border-[#2B3247] flex items-center justify-center text-[#8E96B0] shrink-0">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {/* Always-visible quick verification strip for Pending tab */}
        {opts?.showReviewButtons && req.status === 'pending' && (
          <div className="px-4 py-2.5 bg-[#161A26] border-t border-[#262C3F] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] min-w-0">
              <span className="text-[#8E96B0] font-bold">{req.receiveType}:</span>
              <span className="font-mono-num font-bold text-[#E6EBF5] break-all">
                {req.accountDetails || 'Not provided'}
              </span>
              {req.accountDetails && (
                <button
                  type="button"
                  onClick={() => handleCopy(req.requestId, req.accountDetails)}
                  className="inline-flex items-center gap-1 px-1.5 py-[2px] rounded-[4px] bg-[#252B3E] hover:bg-[#313954] text-[#B8C0D6] text-[10px] font-bold cursor-pointer"
                >
                  {copiedId === req.requestId ? (
                    <>
                      <Check className="w-3 h-3 text-[#2CE07F]" />
                      <span className="text-[#2CE07F]">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleReviewAction(req, 'succeeded', false)}
                className="h-[34px] px-3.5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Approve</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleReviewAction(req, 'failed', false)}
                className="h-[34px] px-3.5 rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5A4F] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Reject</span>
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => void handleReviewAction(req, 'failed', true)}
                className="h-[34px] px-3.5 rounded-[6px] bg-[#D98A16] hover:bg-[#EA9B24] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reject &amp; Refund</span>
              </button>
            </div>
          </div>
        )}

        {/* Expandable Full Details */}
        {isExpanded && (
          <div className="px-4 py-4 bg-[#141824] border-t border-[#262C3F] flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-[11.5px]">
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Recipient</div>
                <div className="text-white font-bold mt-0.5">
                  {req.firstName} {req.lastName}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Email</div>
                <div className="text-white font-semibold mt-0.5 break-all">{req.userEmail}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Account UID</div>
                <div className="text-white font-mono-num font-bold mt-0.5">{req.accountUid}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Payment Method</div>
                <div className="text-white font-bold mt-0.5">{req.method}</div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  {req.receiveType || 'Account / Wallet'}
                </div>
                <div className="flex items-center justify-between gap-2 mt-0.5">
                  <span className="text-[#2CE07F] font-mono-num font-bold break-all">
                    {req.accountDetails || 'Not provided'}
                  </span>
                  {req.accountDetails && (
                    <button
                      type="button"
                      onClick={() => handleCopy(`exp-${req.requestId}`, req.accountDetails)}
                      className="text-[#8E96B0] hover:text-white cursor-pointer shrink-0"
                    >
                      {copiedId === `exp-${req.requestId}` ? (
                        <Check className="w-3.5 h-3.5 text-[#2CE07F]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  )}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Date &amp; Time</div>
                <div className="text-white font-mono-num font-bold mt-0.5">
                  {req.dateStr} &bull; {req.timeStr}
                </div>
              </div>
            </div>

            {req.reviewedByEmail && (
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147] text-[11px] text-[#AEB6CC] flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  <strong className="text-white">Reviewed by:</strong> {req.reviewedByEmail}
                </span>
                {req.reviewedAtMs ? (
                  <span className="font-mono-num">
                    <strong className="text-white">At:</strong> {formatReviewedTime(req.reviewedAtMs)}
                  </span>
                ) : null}
                {req.adminNote && (
                  <span>
                    <strong className="text-white">Note:</strong> {req.adminNote}
                  </span>
                )}
              </div>
            )}

            {opts?.showReviewButtons && req.status === 'pending' && (
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={300}
                  value={noteDrafts[req.requestId] ?? req.adminNote ?? ''}
                  onChange={(e) =>
                    setNoteDrafts((prev) => ({ ...prev, [req.requestId]: e.target.value }))
                  }
                  placeholder="Optional admin verification note..."
                  className="flex-1 h-[36px] px-3 rounded-[6px] bg-[#1B2030] border border-[#2F3750] focus:border-[#0095FF] text-[12px] text-white placeholder-[#5F6882] focus:outline-none"
                />
              </div>
            )}

            {opts?.showInspectUser && userInfo && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setInspectedUserKey(userInfo.key)}
                  className="h-[32px] px-3 rounded-[6px] bg-[#212636] hover:bg-[#2A3147] border border-[#363F5C] text-[11.5px] font-bold text-[#D8E0F2] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <User className="w-3.5 h-3.5" />
                  <span>View User Details</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderUserCard = (
    u: WithdrawalUserSummary,
    serialNo: number,
    mode: 'details' | 'edit'
  ) => {
    const isExpanded = expandedUserKey === u.key;
    return (
      <div
        key={u.key}
        className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] overflow-hidden transition-colors hover:border-[#3A435E]"
      >
        <div
          role="button"
          tabIndex={0}
          onClick={() =>
            setExpandedUserKey((prev) => (prev === u.key ? null : u.key))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedUserKey((prev) => (prev === u.key ? null : u.key));
            }
          }}
          className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="w-[28px] h-[28px] rounded-[6px] bg-[#141824] border border-[#2B3247] text-[11px] font-mono-num font-extrabold text-[#9BA3BC] flex items-center justify-center shrink-0">
              {serialNo}
            </span>
            <div className="w-[40px] h-[40px] rounded-full bg-[#242B3E] border border-[#343E59] flex items-center justify-center overflow-hidden shrink-0">
              {u.avatarUrl ? (
                <img src={u.avatarUrl} alt={u.nickname} className="w-full h-full object-cover" />
              ) : (
                <span className="text-[14px] font-extrabold text-[#D8B8FF]">
                  {(u.fullName || u.email || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[13.5px] font-extrabold text-white truncate">
                  {u.fullName}
                </span>
                <span
                  className={`px-1.5 py-[1px] rounded-[4px] text-[9.5px] font-extrabold uppercase ${
                    u.isOnline
                      ? 'bg-[#0FAF59]/20 text-[#2CE07F]'
                      : 'bg-[#2C3348] text-[#9BA3BC]'
                  }`}
                >
                  {u.isOnline ? 'Online' : 'Offline'}
                </span>
                <span className="px-1.5 py-[1px] rounded-[4px] bg-[#16263A] border border-[#0095FF]/40 text-[#5CC2FF] text-[10px] font-bold">
                  {u.requests.length} {u.requests.length === 1 ? 'withdrawal' : 'withdrawals'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8E96B0] mt-0.5">
                <span className="truncate">{u.email}</span>
                <span className="font-mono-num">UID: {u.accountUid}</span>
                <span>{u.country}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-[10.5px] font-mono-num font-extrabold">
              <span className="px-2 py-1 rounded-[5px] bg-[#F5A623]/15 text-[#FFC470]">
                P:{u.pendingCount}
              </span>
              <span className="px-2 py-1 rounded-[5px] bg-[#0FAF59]/15 text-[#2CE07F]">
                S:{u.succeededCount}
              </span>
              <span className="px-2 py-1 rounded-[5px] bg-[#EC5543]/15 text-[#FF8C82]">
                F:{u.failedCount}
              </span>
            </div>
            <div className="text-right">
              <div className="text-[10px] font-bold uppercase text-[#7D859F]">Live Balance</div>
              <div className="text-[13px] font-extrabold font-mono-num text-[#2CE07F]">
                {formatMoney(u.liveBalance, u.currency)}
              </div>
            </div>
            <div className="w-7 h-7 rounded-[6px] bg-[#141824] border border-[#2B3247] flex items-center justify-center text-[#8E96B0] shrink-0">
              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </div>
          </div>
        </div>

        {isExpanded && (
          <div className="px-4 py-4 bg-[#141824] border-t border-[#262C3F] flex flex-col gap-3">
            {/* User Account Snapshot */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11.5px]">
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Live Balance</div>
                <div className="text-[#2CE07F] font-mono-num font-extrabold mt-0.5">
                  {formatMoney(u.liveBalance, u.currency)}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Demo Balance</div>
                <div className="text-white font-mono-num font-extrabold mt-0.5">
                  {formatMoney(u.demoBalance, u.currency)}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Total Succeeded</div>
                <div className="text-[#2CE07F] font-mono-num font-extrabold mt-0.5">
                  {formatMoney(u.succeededTotal, u.currency)}
                </div>
              </div>
              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Total Pending</div>
                <div className="text-[#FFC470] font-mono-num font-extrabold mt-0.5">
                  {formatMoney(u.pendingTotal, u.currency)}
                </div>
              </div>
            </div>

            <div className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] pt-1">
              Withdrawal History ({u.requests.length})
            </div>

            <div className="flex flex-col gap-2">
              {u.requests.map((req, rIdx) => {
                const sm = statusMeta(req.status);
                return (
                  <div
                    key={req.requestId}
                    className="px-3.5 py-2.5 rounded-[7px] bg-[#1B2030] border border-[#2A3147] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-[10.5px] font-mono-num font-bold text-[#7D859F] w-5 shrink-0">
                        {rIdx + 1}.
                      </span>
                      <PaymentMethodIcon methodId={req.methodId} methodName={req.method} />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-[12.5px] font-extrabold text-white">
                            {req.method}
                          </span>
                          <span className="text-[11px] font-mono-num text-[#8E96B0]">
                            #{req.requestId}
                          </span>
                          <span
                            className={`px-1.5 py-[1px] rounded-[4px] border text-[9.5px] font-extrabold uppercase ${sm.className}`}
                          >
                            {sm.label}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#8E96B0] mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                          <span className="font-mono-num">
                            {req.dateStr} {req.timeStr}
                          </span>
                          <span className="break-all">
                            {req.receiveType}: {req.accountDetails || 'N/A'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      <span className="text-[13.5px] font-extrabold font-mono-num text-white">
                        {formatMoney(req.amount, req.currency)}
                      </span>
                      {mode === 'edit' && (
                        <button
                          type="button"
                          onClick={() => openEditModal(req)}
                          className="h-[32px] px-3 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Edit</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  const tabHeaderInfo: Record<Exclude<WithdrawalSubTab, null>, { title: string; subtitle: string; icon: React.ReactNode }> = {
    allUsers: {
      title: 'All Withdrawal Users',
      subtitle: 'Serial list of all users who have submitted at least one withdrawal request.',
      icon: <Users className="w-4 h-4 text-[#5CC2FF]" />,
    },
    pending: {
      title: 'All Pending Withdrawals',
      subtitle: 'Review pending requests and verify using Approve, Reject, or Reject & Refund.',
      icon: <Clock className="w-4 h-4 text-[#FFC470]" />,
    },
    failed: {
      title: 'All Failed Withdrawals',
      subtitle: 'Complete list of rejected and failed withdrawal requests per user.',
      icon: <XCircle className="w-4 h-4 text-[#FF8C82]" />,
    },
    succeeded: {
      title: 'Success Withdrawals',
      subtitle: 'Archive of approved withdrawal requests saved for review and audit.',
      icon: <CheckCircle2 className="w-4 h-4 text-[#2CE07F]" />,
    },
    recent: {
      title: 'All Recent History',
      subtitle: 'Chronological timeline of all pending, succeeded, and failed withdrawals.',
      icon: <History className="w-4 h-4 text-[#D8B8FF]" />,
    },
    edit: {
      title: 'User History Edit',
      subtitle: 'Edit withdrawal date, time, payment method, wallet, amount, or status live across devices.',
      icon: <Edit3 className="w-4 h-4 text-[#2CE07F]" />,
    },
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="withdrawal-service-hub"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={MODAL_TRANSITION}
          className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden select-none"
        >
          {/* Main Withdrawal Service Control Hub */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex items-center gap-2 shrink-0">
                  <img
                    src="/assets/aistudio/quotex-white-logo-transparent_3de1cf84.png"
                    alt="QUOTEX PRO Logo"
                    className="w-[24px] h-[24px] object-contain shrink-0 theme-invert-icon"
                  />
                  <span className="text-[15px] sm:text-[16px] font-extrabold tracking-[0.04em] text-white leading-none">
                    QUOTEX PRO
                  </span>
                </div>
                <span className="h-4 w-[1px] bg-[#323A52] hidden sm:inline-block" />
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#162721] border border-[#0FAF59]/60 text-[#2CE07F] text-[10.5px] font-extrabold uppercase tracking-[0.04em]">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>VERIFIED ADMIN</span>
                </span>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Withdrawal Service"
                className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6">
            <div className="max-w-[1320px] mx-auto flex flex-col gap-4 sm:gap-5 pb-8">
              {/* Control Panel matching Broker Website Admin Control */}
              <section className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 pb-4 border-b border-[#2C3348]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[17px] sm:text-[19px] font-extrabold text-white leading-snug">
                        Withdrawal Service Control
                      </h1>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase">
                        Super Admin
                      </span>
                    </div>
                    <p className="text-[12px] text-[#8E96B0] mt-0.5 leading-relaxed">
                      Manage withdrawal users, manual pending verification, failed/succeeded archives, recent timeline, and live history editing.
                    </p>
                  </div>

                  {!isCloudAdminConnected && onConnectCloudAdmin && (
                    <button
                      type="button"
                      disabled={connectingCloud}
                      onClick={() => void handleConnectCloud()}
                      className="h-[36px] px-3.5 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 self-start lg:self-auto"
                    >
                      <Cloud className="w-3.5 h-3.5 shrink-0" />
                      <span>{connectingCloud ? 'Connecting...' : 'Connect Google Admin'}</span>
                    </button>
                  )}
                </div>

                {rulesPending && (
                  <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-[7px] bg-[#F5A623]/12 border border-[#F5A623]/40 text-[#FFC470] text-[12px] font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>
                      Updated Firestore security rules are ready in the project. Publish them in Firebase Console if cloud edits show permission errors.
                    </span>
                  </div>
                )}

                {/* 6 Interactive Box Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-3.5">
                  {/* BOX 1: ALL WITHDRAWAL USER */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('allUsers')}
                    className="group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/65 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/50 flex items-center justify-center shrink-0">
                        <Users className="w-[18px] h-[18px] text-[#4DB8FF]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          ALL WITHDRAWAL USER
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {withdrawalUsers.length} users with withdrawals
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#4DB8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 2: ALL PENDING WITHDRAWAL */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('pending')}
                    className="group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                        <Clock className="w-[18px] h-[18px] text-[#FFC470]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          ALL PENDING WITHDRAWAL
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {pendingRequests.length} awaiting manual review
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 3: ALL FAILED WITHDRAWAL */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('failed')}
                    className="group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#EC5543]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#2E1A1B] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                        <XCircle className="w-[18px] h-[18px] text-[#FF8C82]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          ALL FAILED WITHDRAWAL
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {failedRequests.length} failed / rejected
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FF8C82] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 4: SUCCESS WITHDRAWAL */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('succeeded')}
                    className="group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-[18px] h-[18px] text-[#2CE07F]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          SUCCESS WITHDRAWAL
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {succeededRequests.length} approved &amp; verified
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 5: ALL RECENT HISTORY */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('recent')}
                    className="group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#8F4DFF]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#211836] border border-[#6E34BC]/70 flex items-center justify-center shrink-0">
                        <History className="w-[18px] h-[18px] text-[#D8B8FF]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          ALL RECENT HISTORY
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {sortedRequests.length} total records
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#D8B8FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 6: USER HISTORY EDIT */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('edit')}
                    className="group min-h-[86px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#2CE07F]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/50 flex items-center justify-center shrink-0">
                        <Edit3 className="w-[18px] h-[18px] text-[#2CE07F]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          USER HISTORY EDIT
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                          Edit time, method &amp; amount live
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                </div>

                {/* Compact Summary Footer */}
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-3 border-t border-[#2C3348] text-[11px] text-[#8E96B0]">
                  <span className="flex items-center gap-1.5">
                    <Wallet className="w-3.5 h-3.5 text-[#2CE07F]" />
                    <strong className="text-white">Cloud Admin:</strong>{' '}
                    <span className="text-[#2CE07F] font-semibold">
                      {cloudAuthEmail || 'Not connected'}
                    </span>
                  </span>
                  <span className="font-mono-num">
                    <strong className="text-[#FFC470]">{pendingRequests.length}</strong> Pending
                  </span>
                  <span className="font-mono-num">
                    <strong className="text-[#2CE07F]">{succeededRequests.length}</strong> Succeeded
                  </span>
                  <span className="font-mono-num">
                    <strong className="text-[#FF8C82]">{failedRequests.length}</strong> Failed
                  </span>
                </div>
              </section>
            </div>
          </div>

          {/* ================================================================
              SUB-TAB FULLSCREEN OVERLAYS (Same smooth slide/fade animation)
              ================================================================ */}
          <AnimatePresence>
            {activeTab && (
              <motion.div
                key={`wd-subtab-${activeTab}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                transition={MODAL_TRANSITION}
                className="fixed inset-0 z-[118] bg-[#151824] flex flex-col overflow-hidden"
              >
                <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
                  <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[38px] h-[38px] rounded-[8px] bg-[#212636] border border-[#343E59] flex items-center justify-center shrink-0">
                        {tabHeaderInfo[activeTab].icon}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                          {tabHeaderInfo[activeTab].title}
                        </h2>
                        <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                          {tabHeaderInfo[activeTab].subtitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab(null)}
                      aria-label="Back to Withdrawal Service"
                      className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </header>

                <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6">
                  <div className="max-w-[1320px] mx-auto flex flex-col gap-4 pb-8">
                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="w-4 h-4 text-[#7D859F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={
                          activeTab === 'allUsers' || activeTab === 'edit'
                            ? 'Search by email, UID, name, or country...'
                            : 'Search by email, UID, request ID, method, or wallet...'
                        }
                        className="w-full h-[42px] pl-10 pr-4 rounded-[8px] bg-[#1D2231] border border-[#2F3750] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5F6882] focus:outline-none"
                      />
                    </div>

                    {feedback && (
                      <div
                        className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-[7px] border text-[12.5px] font-bold ${
                          feedback.ok
                            ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                            : 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FF8C82]'
                        }`}
                      >
                        <span>{feedback.msg}</span>
                        <button
                          type="button"
                          onClick={() => setFeedback(null)}
                          className="p-0.5 opacity-80 hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    {/* TAB 1: ALL WITHDRAWAL USER */}
                    {activeTab === 'allUsers' && (() => {
                      const list = withdrawalUsers.filter(matchesUserSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            No users with withdrawal requests found.
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-2.5">
                          {list.map((u, idx) => renderUserCard(u, idx + 1, 'details'))}
                        </div>
                      );
                    })()}

                    {/* TAB 2: ALL PENDING WITHDRAWAL */}
                    {activeTab === 'pending' && (() => {
                      const list = pendingRequests.filter(matchesReqSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            No pending withdrawal requests waiting for verification.
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-3">
                          {list.map((req, idx) =>
                            renderWithdrawalRow(req, {
                              serialNo: idx + 1,
                              showReviewButtons: true,
                              showInspectUser: true,
                            })
                          )}
                        </div>
                      );
                    })()}

                    {/* TAB 3: ALL FAILED WITHDRAWAL */}
                    {activeTab === 'failed' && (() => {
                      const list = failedRequests.filter(matchesReqSearch);
                      return (
                        <div className="flex flex-col gap-4">
                          {failedUsers.length > 0 && (
                            <div className="bg-[#212636] border border-[#EC5543]/35 rounded-[9px] p-4">
                              <div className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#FF8C82] mb-2.5">
                                Failed Count by User ({failedUsers.length})
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {failedUsers.map((u) => (
                                  <button
                                    key={u.key}
                                    type="button"
                                    onClick={() => setInspectedUserKey(u.key)}
                                    className="px-3 py-1.5 rounded-[6px] bg-[#181C29] hover:bg-[#23293C] border border-[#2E354B] text-[11.5px] font-bold text-white inline-flex items-center gap-2 cursor-pointer transition-colors"
                                  >
                                    <span>{u.fullName}</span>
                                    <span className="px-1.5 py-[1px] rounded-[4px] bg-[#EC5543]/20 text-[#FF8C82] font-mono-num text-[10px]">
                                      {u.failedCount} failed
                                    </span>
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}

                          {list.length === 0 ? (
                            <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                              No failed or rejected withdrawals found.
                            </div>
                          ) : (
                            <div className="flex flex-col gap-2.5">
                              {list.map((req, idx) =>
                                renderWithdrawalRow(req, {
                                  serialNo: idx + 1,
                                  showInspectUser: true,
                                })
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })()}

                    {/* TAB 4: SUCCESS WITHDRAWAL */}
                    {activeTab === 'succeeded' && (() => {
                      const list = succeededRequests.filter(matchesReqSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            No succeeded withdrawal records found yet.
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-2.5">
                          {list.map((req, idx) =>
                            renderWithdrawalRow(req, {
                              serialNo: idx + 1,
                              showInspectUser: true,
                            })
                          )}
                        </div>
                      );
                    })()}

                    {/* TAB 5: ALL RECENT HISTORY */}
                    {activeTab === 'recent' && (() => {
                      const list = sortedRequests.filter(matchesReqSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            No recent withdrawal history available.
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-2.5">
                          {list.map((req, idx) =>
                            renderWithdrawalRow(req, {
                              serialNo: idx + 1,
                              showInspectUser: true,
                            })
                          )}
                        </div>
                      );
                    })()}

                    {/* TAB 6: USER HISTORY EDIT */}
                    {activeTab === 'edit' && (() => {
                      const list = withdrawalUsers.filter(matchesUserSearch);
                      if (list.length === 0) {
                        return (
                          <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                            No users with withdrawal history to edit.
                          </div>
                        );
                      }
                      return (
                        <div className="flex flex-col gap-2.5">
                          {list.map((u, idx) => renderUserCard(u, idx + 1, 'edit'))}
                        </div>
                      );
                    })()}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* INSPECT SINGLE USER DETAILS MODAL */}
          <AnimatePresence>
            {inspectedUser && (
              <motion.div
                key="wd-inspect-user"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[122] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
                onClick={() => setInspectedUserKey(null)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={MODAL_TRANSITION}
                  className="w-full max-w-[780px] max-h-[88vh] bg-[#1B2030] border border-[#313A54] rounded-[10px] shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-5 py-4 bg-[#161A26] border-b border-[#2A3147] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-extrabold text-white truncate">
                        {inspectedUser.fullName} &mdash; Withdrawal Details
                      </h3>
                      <p className="text-[11.5px] text-[#8E96B0] truncate">
                        {inspectedUser.email} &bull; UID: {inspectedUser.accountUid}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedUserKey(null)}
                      aria-label="Close user details"
                      className="w-[34px] h-[34px] rounded-[6px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto dark-scroll p-5 flex flex-col gap-4">
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11.5px]">
                      <div className="px-3 py-2 rounded-[6px] bg-[#141824] border border-[#2A3147]">
                        <div className="text-[10px] font-bold text-[#7D859F] uppercase">Live Balance</div>
                        <div className="text-[#2CE07F] font-mono-num font-extrabold mt-0.5">
                          {formatMoney(inspectedUser.liveBalance, inspectedUser.currency)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-[6px] bg-[#141824] border border-[#2A3147]">
                        <div className="text-[10px] font-bold text-[#7D859F] uppercase">Total Count</div>
                        <div className="text-white font-mono-num font-extrabold mt-0.5">
                          {inspectedUser.requests.length}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-[6px] bg-[#141824] border border-[#2A3147]">
                        <div className="text-[10px] font-bold text-[#7D859F] uppercase">Succeeded</div>
                        <div className="text-[#2CE07F] font-mono-num font-extrabold mt-0.5">
                          {formatMoney(inspectedUser.succeededTotal, inspectedUser.currency)}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-[6px] bg-[#141824] border border-[#2A3147]">
                        <div className="text-[10px] font-bold text-[#7D859F] uppercase">Failed</div>
                        <div className="text-[#FF8C82] font-mono-num font-extrabold mt-0.5">
                          {inspectedUser.failedCount} ({formatMoney(inspectedUser.failedTotal, inspectedUser.currency)})
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      {inspectedUser.requests.map((r) => {
                        const sm = statusMeta(r.status);
                        return (
                          <div
                            key={r.requestId}
                            className="px-3.5 py-2.5 rounded-[7px] bg-[#141824] border border-[#2A3147] flex flex-wrap items-center justify-between gap-2.5 text-[12px]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <PaymentMethodIcon methodId={r.methodId} methodName={r.method} />
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-extrabold text-white">{r.method}</span>
                                  <span className="font-mono-num text-[11px] text-[#8E96B0]">
                                    #{r.requestId}
                                  </span>
                                  <span
                                    className={`px-1.5 py-[1px] rounded-[4px] border text-[9.5px] font-extrabold uppercase ${sm.className}`}
                                  >
                                    {sm.label}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#8E96B0] font-mono-num mt-0.5">
                                  {r.dateStr} {r.timeStr} &bull; {r.receiveType}: {r.accountDetails || 'N/A'}
                                </div>
                              </div>
                            </div>
                            <span className="font-mono-num font-extrabold text-white">
                              {formatMoney(r.amount, r.currency)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* EDIT WITHDRAWAL HISTORY MODAL (TAB 6) */}
          <AnimatePresence>
            {editingReq && (
              <motion.div
                key="wd-edit-modal"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="fixed inset-0 z-[124] bg-black/78 backdrop-blur-[2px] flex items-center justify-center p-4"
                onClick={() => !editSaving && setEditingReq(null)}
              >
                <motion.form
                  onSubmit={(e) => void handleSaveEdit(e)}
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 10 }}
                  transition={MODAL_TRANSITION}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[560px] max-h-[90vh] bg-[#1B2030] border border-[#313A54] rounded-[10px] shadow-[0_28px_80px_rgba(0,0,0,0.88)] flex flex-col overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#161A26] border-b border-[#2A3147] flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-extrabold text-white truncate">
                        Edit Withdrawal #{editingReq.requestId}
                      </h3>
                      <p className="text-[11.5px] text-[#8E96B0] truncate">
                        {editingReq.userEmail} &bull; UID: {editingReq.accountUid}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={editSaving}
                      onClick={() => setEditingReq(null)}
                      aria-label="Close edit modal"
                      className="w-[34px] h-[34px] rounded-[6px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto dark-scroll p-5 flex flex-col gap-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                          Date (DD.MM.YYYY)
                        </label>
                        <input
                          type="text"
                          value={editDateStr}
                          maxLength={16}
                          onChange={(e) => setEditDateStr(e.target.value)}
                          placeholder="23.12.2026"
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                          Time (HH:MM:SS)
                        </label>
                        <input
                          type="text"
                          value={editTimeStr}
                          maxLength={16}
                          onChange={(e) => setEditTimeStr(e.target.value)}
                          placeholder="14:30:00"
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                          Payment Method
                        </label>
                        <select
                          value={editMethod}
                          onChange={(e) => handleMethodSelect(e.target.value)}
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-bold text-white focus:outline-none"
                        >
                          {!ALL_PAYMENT_METHODS.some(
                            (m) => m.name.toLowerCase() === editMethod.toLowerCase()
                          ) && <option value={editMethod}>{editMethod}</option>}
                          {ALL_PAYMENT_METHODS.map((m) => (
                            <option key={m.id} value={m.name}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                          Withdrawal Amount ({editingReq.currency})
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="10"
                          value={editAmount}
                          onChange={(e) => setEditAmount(e.target.value)}
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-mono-num font-bold text-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                          Receive Type
                        </label>
                        <input
                          type="text"
                          list="wd-receive-types"
                          maxLength={48}
                          value={editReceiveType}
                          onChange={(e) => setEditReceiveType(e.target.value)}
                          placeholder="Binance account ID"
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-semibold text-white focus:outline-none"
                        />
                        <datalist id="wd-receive-types">
                          {RECEIVE_TYPE_SUGGESTIONS.map((s) => (
                            <option key={s} value={s} />
                          ))}
                        </datalist>
                      </div>

                      <div>
                        <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                          Status
                        </label>
                        <select
                          value={editStatus}
                          onChange={(e) =>
                            setEditStatus(e.target.value as WithdrawalRequestStatus)
                          }
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-bold text-white focus:outline-none"
                        >
                          <option value="pending">Pending</option>
                          <option value="succeeded">Succeeded</option>
                          <option value="failed">Failed</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                        Account / Wallet Details
                      </label>
                      <input
                        type="text"
                        maxLength={160}
                        value={editAccountDetails}
                        onChange={(e) => setEditAccountDetails(e.target.value)}
                        placeholder="Wallet address, phone number, or Pay ID"
                        className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[13px] font-mono-num text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0] mb-1">
                        Admin Note (Optional)
                      </label>
                      <input
                        type="text"
                        maxLength={300}
                        value={editAdminNote}
                        onChange={(e) => setEditAdminNote(e.target.value)}
                        placeholder="Internal note for this edit..."
                        className="w-full h-[40px] px-3 rounded-[6px] bg-[#141824] border border-[#2F3750] focus:border-[#0095FF] text-[12.5px] text-white focus:outline-none"
                      />
                    </div>

                    {editError && (
                      <div className="flex items-start gap-2 px-3 py-2 rounded-[6px] bg-[#EC5543]/15 border border-[#EC5543]/40 text-[#FF8C82] text-[12px] font-semibold">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{editError}</span>
                      </div>
                    )}
                  </div>

                  <div className="px-5 py-3.5 bg-[#161A26] border-t border-[#2A3147] flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={editSaving}
                      onClick={() => setEditingReq(null)}
                      className="h-[38px] px-4 rounded-[6px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] text-[12.5px] font-bold cursor-pointer transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editSaving}
                      className="h-[38px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{editSaving ? 'Saving...' : 'Save Live Changes'}</span>
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
