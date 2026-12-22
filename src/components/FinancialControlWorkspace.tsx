import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  ArrowUpFromLine,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  History,
  Landmark,
  Mail,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { CurrencyCode, ManagedUserRecord } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import {
  CloudWithdrawalRequest,
  WithdrawalRequestStatus,
} from '../firebase';
import {
  FinancialTransactionRecord,
  FinancialTransactionStatus,
} from '../utils/financialHistory';
import {
  AdminCreateOwnTransactionInput,
  AdminEditOwnTransactionInput,
  AdminFinancialAccessOverlay,
} from './AdminFinancialAccessPanel';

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

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

type FinancialView = 'hub' | 'withdrawal' | 'withdrawalUsers';
type WithdrawalFilter = 'all' | 'pending' | 'failed' | 'succeeded';
type HistoryRangeTab = 'pending' | '3d' | '7d' | 'all';

interface FinancialUserEntry {
  key: string;
  userId: string;
  accountUid: string;
  ownerUid?: string;
  email: string;
  nickname: string;
  firstName: string;
  lastName: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  avatarUrl?: string;
  isOnline: boolean;
  isCloudSynced: boolean;
  managedUser: ManagedUserRecord | null;
  requests: CloudWithdrawalRequest[];
  pendingCount: number;
  failedCount: number;
  succeededCount: number;
  pendingTotal: number;
  succeededTotal: number;
  latestRequestAtMs: number;
}

interface FinancialControlOverlayProps {
  open: boolean;
  isBn: boolean;
  isCloudAdminConnected: boolean;
  cloudAuthEmail: string | null;
  managedUsers: ManagedUserRecord[];
  withdrawalRequests: CloudWithdrawalRequest[];
  rulesPending?: boolean;
  utcNowMs: number;
  onClose: () => void;
  onConnectCloudAdmin?: () => Promise<boolean>;
  onReviewWithdrawal: (
    request: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    options?: { adminNote?: string; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  ownAccountId?: string;
  ownAccountEmail?: string;
  ownCurrency?: CurrencyCode;
  ownLiveBalance?: number;
  ownTransactions?: FinancialTransactionRecord[];
  onCreateOwnTransaction?: (input: AdminCreateOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onReviewOwnTransaction?: (
    tx: FinancialTransactionRecord,
    nextStatus: FinancialTransactionStatus,
    options?: { refundLiveBalance?: boolean }
  ) => { ok: boolean; message: string };
  onEditOwnTransaction?: (input: AdminEditOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
}

function formatMoney(amount: number, currency: string): string {
  const sym = getCurrencyConfig(currency as CurrencyCode)?.symbol || '$';
  return `${sym}${amount.toLocaleString('en-US', {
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

export const FinancialControlOverlay: React.FC<FinancialControlOverlayProps> = ({
  open,
  isBn,
  isCloudAdminConnected,
  cloudAuthEmail,
  managedUsers,
  withdrawalRequests,
  rulesPending = false,
  utcNowMs,
  onClose,
  onConnectCloudAdmin,
  onReviewWithdrawal,
  ownAccountId = '',
  ownAccountEmail = '',
  ownCurrency = 'USD',
  ownLiveBalance = 0,
  ownTransactions = [],
  onCreateOwnTransaction,
  onReviewOwnTransaction,
  onEditOwnTransaction,
}) => {
  const [view, setView] = useState<FinancialView>('hub');
  const [adminAccessOpen, setAdminAccessOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<WithdrawalFilter>('all');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [historyUserKey, setHistoryUserKey] = useState<string | null>(null);
  const [historyTab, setHistoryTab] = useState<HistoryRangeTab>('all');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [savingReqId, setSavingReqId] = useState<string | null>(null);
  const [modalFeedback, setModalFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectingCloud, setConnectingCloud] = useState(false);

  useEffect(() => {
    if (!open) return;
    setView('hub');
    setAdminAccessOpen(false);
    setSearchQuery('');
    setStatusFilter('all');
    setExpandedKeys({});
    setHistoryUserKey(null);
    setModalFeedback(null);
  }, [open]);

  useEffect(() => {
    if (!open || adminAccessOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (historyUserKey) {
          setHistoryUserKey(null);
          setModalFeedback(null);
        } else if (view === 'withdrawalUsers') {
          setView('withdrawal');
        } else if (view === 'withdrawal') {
          setView('hub');
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, adminAccessOpen, historyUserKey, view, onClose]);

  const userEntries = useMemo<FinancialUserEntry[]>(() => {
    const byUid = new Map<string, FinancialUserEntry>();

    for (const u of managedUsers) {
      const uidKey = u.uid || u.id;
      byUid.set(uidKey, {
        key: uidKey,
        userId: u.id,
        accountUid: u.uid,
        ownerUid: u.cloudOwnerUid,
        email: u.email,
        nickname: u.nickname || `#${u.uid}`,
        firstName: u.firstName || '',
        lastName: u.lastName || '',
        country: u.country || 'Not set',
        currency: u.currency || 'USD',
        liveBalance: u.liveBalance,
        demoBalance: u.demoBalance,
        avatarUrl: u.avatarUrl ?? undefined,
        isOnline: Boolean(u.isOnline && !u.isClosed),
        isCloudSynced: Boolean(u.isCloudSynced),
        managedUser: u,
        requests: [],
        pendingCount: 0,
        failedCount: 0,
        succeededCount: 0,
        pendingTotal: 0,
        succeededTotal: 0,
        latestRequestAtMs: 0,
      });
    }

    for (const req of withdrawalRequests) {
      let entry = byUid.get(req.accountUid);
      if (!entry) {
        // Fallback match by ownerUid or email if accountUid changed
        for (const existing of byUid.values()) {
          if (
            (req.ownerUid && existing.ownerUid && existing.ownerUid === req.ownerUid) ||
            (req.userEmail && existing.email.toLowerCase() === req.userEmail.toLowerCase())
          ) {
            entry = existing;
            break;
          }
        }
      }
      if (!entry) {
        const key = req.accountUid || req.ownerUid || req.requestId;
        entry = {
          key,
          userId: key,
          accountUid: req.accountUid || key,
          ownerUid: req.ownerUid,
          email: req.userEmail || 'Unknown email',
          nickname: `${req.firstName} ${req.lastName}`.trim() || `#${req.accountUid}`,
          firstName: req.firstName,
          lastName: req.lastName,
          country: 'Not set',
          currency: req.currency || 'USD',
          liveBalance: 0,
          demoBalance: 0,
          isOnline: false,
          isCloudSynced: true,
          managedUser: null,
          requests: [],
          pendingCount: 0,
          failedCount: 0,
          succeededCount: 0,
          pendingTotal: 0,
          succeededTotal: 0,
          latestRequestAtMs: 0,
        };
        byUid.set(key, entry);
      }

      entry.requests.push(req);
      if (req.status === 'pending') {
        entry.pendingCount += 1;
        entry.pendingTotal += req.amount;
      } else if (req.status === 'failed') {
        entry.failedCount += 1;
      } else if (req.status === 'succeeded') {
        entry.succeededCount += 1;
        entry.succeededTotal += req.amount;
      }
      if (req.createdAtMs > entry.latestRequestAtMs) {
        entry.latestRequestAtMs = req.createdAtMs;
      }
    }

    // Strictly show only users who have at least one financial transaction/request
    const list = Array.from(byUid.values()).filter((entry) => entry.requests.length > 0);
    for (const entry of list) {
      entry.requests.sort((a, b) => b.createdAtMs - a.createdAtMs);
    }

    // Prioritize users with active pending requests, then recent withdrawal activity, then online users
    list.sort((a, b) => {
      if (a.pendingCount !== b.pendingCount) return b.pendingCount - a.pendingCount;
      if (a.latestRequestAtMs !== b.latestRequestAtMs) {
        return b.latestRequestAtMs - a.latestRequestAtMs;
      }
      if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
      return b.liveBalance - a.liveBalance;
    });

    return list;
  }, [managedUsers, withdrawalRequests]);

  // Global & user-based counts for the 4 filter buttons
  const counts = useMemo(() => {
    let usersPending = 0;
    let usersFailed = 0;
    let usersSucceeded = 0;
    let reqPending = 0;
    let reqFailed = 0;
    let reqSucceeded = 0;
    for (const u of userEntries) {
      if (u.pendingCount > 0) usersPending += 1;
      if (u.failedCount > 0) usersFailed += 1;
      if (u.succeededCount > 0) usersSucceeded += 1;
      reqPending += u.pendingCount;
      reqFailed += u.failedCount;
      reqSucceeded += u.succeededCount;
    }
    return {
      totalUsers: userEntries.length,
      usersPending,
      usersFailed,
      usersSucceeded,
      totalRequests: withdrawalRequests.length,
      reqPending,
      reqFailed,
      reqSucceeded,
    };
  }, [userEntries, withdrawalRequests.length]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return userEntries.filter((entry) => {
      if (statusFilter === 'pending' && entry.pendingCount === 0) return false;
      if (statusFilter === 'failed' && entry.failedCount === 0) return false;
      if (statusFilter === 'succeeded' && entry.succeededCount === 0) return false;

      if (!q) return true;
      return (
        entry.email.toLowerCase().includes(q) ||
        entry.accountUid.toLowerCase().includes(q) ||
        entry.nickname.toLowerCase().includes(q) ||
        entry.requests.some((r) => r.requestId.toLowerCase().includes(q))
      );
    });
  }, [userEntries, searchQuery, statusFilter]);

  const activeHistoryUser = useMemo(
    () => (historyUserKey ? userEntries.find((u) => u.key === historyUserKey) ?? null : null),
    [historyUserKey, userEntries]
  );

  const visibleHistoryRequests = useMemo(() => {
    if (!activeHistoryUser) return [];
    const now = utcNowMs || Date.now();
    return activeHistoryUser.requests.filter((req) => {
      if (historyTab === 'pending') return req.status === 'pending';
      if (historyTab === '3d') return now - req.createdAtMs <= THREE_DAYS_MS;
      if (historyTab === '7d') return now - req.createdAtMs <= SEVEN_DAYS_MS;
      return true;
    });
  }, [activeHistoryUser, historyTab, utcNowMs]);

  const handleConnectCloud = async () => {
    if (!onConnectCloudAdmin || connectingCloud) return;
    setConnectingCloud(true);
    try {
      await onConnectCloudAdmin();
    } finally {
      setConnectingCloud(false);
    }
  };

  const handleCopyText = (id: string, text: string) => {
    try {
      void navigator.clipboard.writeText(text);
    } catch {
      // Ignore clipboard failure
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
  };

  const handleOpenHistory = (entry: FinancialUserEntry) => {
    setHistoryUserKey(entry.key);
    setModalFeedback(null);
    setHistoryTab(entry.pendingCount > 0 ? 'pending' : '7d');
  };

  const handleReviewClick = async (
    req: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    refundLiveBalance = false
  ) => {
    setSavingReqId(req.requestId);
    setModalFeedback(null);
    const adminNote = (noteDrafts[req.requestId] ?? req.adminNote ?? '').trim();
    try {
      const res = await onReviewWithdrawal(req, nextStatus, {
        adminNote,
        refundLiveBalance,
      });
      setModalFeedback({ ok: res.ok, msg: res.message });
    } catch {
      setModalFeedback({
        ok: false,
        msg: isBn ? 'রিভিউ আপডেট করা যায়নি।' : 'Failed to update withdrawal status.',
      });
    } finally {
      setSavingReqId(null);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
        >
          {/* STICKY TOP BAR */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1380px] mx-auto flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {(view === 'withdrawal' || view === 'withdrawalUsers') && (
                    <button
                      type="button"
                      onClick={() => {
                        setHistoryUserKey(null);
                        setView(view === 'withdrawalUsers' ? 'withdrawal' : 'hub');
                      }}
                      className="w-[36px] h-[36px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                      title={
                        view === 'withdrawalUsers'
                          ? isBn
                            ? 'উইথড্রয়াল সার্ভিসে ফিরুন'
                            : 'Back to Withdrawal Service'
                          : isBn
                          ? 'ফিনান্সিয়াল কন্ট্রোলে ফিরুন'
                          : 'Back to Financial Control'
                      }
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                  )}

                  <div className="w-[38px] h-[38px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/60 flex items-center justify-center shrink-0">
                    {view === 'withdrawalUsers' ? (
                      <Users className="w-5 h-5 text-[#2CE07F]" />
                    ) : view === 'withdrawal' ? (
                      <ArrowUpFromLine className="w-5 h-5 text-[#2CE07F]" />
                    ) : (
                      <Landmark className="w-5 h-5 text-[#2CE07F]" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                        {view === 'withdrawalUsers'
                          ? isBn
                            ? 'অল ফিনান্সিয়াল সার্ভিস ইউজার'
                            : 'All Financial Service Users'
                          : view === 'withdrawal'
                          ? isBn
                            ? 'উইথড্রয়াল সার্ভিস'
                            : 'Withdrawal Service'
                          : isBn
                          ? 'ফিনান্সিয়াল কন্ট্রোল (Financial Access)'
                          : 'Financial Control & Access'}
                      </h2>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                        <ShieldCheck className="w-3 h-3" />
                        <span>{isBn ? 'সুপার অ্যাডমিন' : 'Super Admin Only'}</span>
                      </span>
                      {onConnectCloudAdmin && (
                        <button
                          type="button"
                          onClick={() => void handleConnectCloud()}
                          disabled={connectingCloud}
                          className={`px-2 py-[2px] rounded-[4px] border text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                            isCloudAdminConnected
                              ? 'bg-[#0FAF59]/15 border-[#0FAF59]/45 text-[#2CE07F]'
                              : 'bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border-[#F5A623]/45 text-[#FFC470]'
                          }`}
                          title={cloudAuthEmail || 'Connect Super Admin Google Account'}
                        >
                          {isCloudAdminConnected ? (
                            <Cloud className="w-3 h-3 shrink-0" />
                          ) : (
                            <CloudOff className="w-3 h-3 shrink-0" />
                          )}
                          <span>
                            {connectingCloud
                              ? isBn
                                ? 'কানেক্ট হচ্ছে...'
                                : 'Connecting...'
                              : isCloudAdminConnected
                              ? isBn
                                ? 'লাইভ ক্লাউড সিঙ্ক অন'
                                : 'Live Cloud Sync ON'
                              : isBn
                              ? 'Google কানেক্ট করুন'
                              : 'Connect Google'}
                          </span>
                        </button>
                      )}
                    </div>
                    <p className="text-[11.5px] text-[#8E96B0] truncate">
                      {view === 'withdrawalUsers'
                        ? isBn
                          ? 'ইমেইল বা ট্রেডার UID দিয়ে সার্চ করে ইউজারের রিসেন্ট উইথড্রয়াল হিস্ট্রি ও ম্যানুয়াল রিভিউ করুন।'
                          : 'Search by Email or Trader UID, filter users by withdrawal status, and manually verify requests live across devices.'
                        : view === 'withdrawal'
                        ? isBn
                          ? 'উইথড্রয়াল সার্ভিসের কন্ট্রোল অপশন এখান থেকে ওপেন করুন।'
                          : 'Open and manage Withdrawal Service options and user verifications.'
                        : isBn
                        ? 'ইউজারের ডিপোজিট এবং উইথড্রয়াল ম্যানুয়ালি ভেরিফিকেশন ও কন্ট্রোল করার জন্য সার্ভিস সিলেক্ট করুন।'
                        : 'Select Deposit Service or Withdrawal Service to manually review and verify user transactions.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label={isBn ? 'বন্ধ করুন' : 'Close Financial Control'}
                  className="w-[40px] h-[40px] rounded-[8px] bg-[#252B3E] hover:bg-[#EC5543]/20 border border-[#363F5B] hover:border-[#EC5543]/60 text-[#D6DBE8] hover:text-[#FF7A70] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5 stroke-[2.5]" />
                </button>
              </div>

              {rulesPending && (
                <div className="px-3.5 py-2.5 rounded-[6px] bg-[#F5A623]/12 border border-[#F5A623]/45 text-[12px] text-[#FFD38A] flex flex-wrap items-center justify-between gap-2">
                  <span>
                    {isBn
                      ? 'লাইভ উইথড্রয়াল সিঙ্ক চালু করতে Firebase Console-এ আপডেট করা firestore.rules ফাইলটি পাবলিশ করুন।'
                      : 'Publish the updated firestore.rules file in Firebase Console to enable live cross-device withdrawal sync.'}
                  </span>
                </div>
              )}

              {/* SEARCH + 4 RIGHT-SIDE FILTER BUTTONS (ONLY IN ALL FINANCIAL SERVICE USERS VIEW) */}
              {view === 'withdrawalUsers' && (
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                  <div className="relative flex-1 lg:max-w-[460px]">
                    <Search className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={
                        isBn
                          ? 'ইমেইল অথবা ট্রেডার UID দিয়ে সার্চ করুন...'
                          : 'Search by Email or Trader UID (e.g. 91973015)...'
                      }
                      className="w-full h-[38px] pl-9 pr-8 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-semibold text-white placeholder-[#5B6480] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white p-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Right-Side 4 Requested Filter Options */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        {
                          id: 'all' as const,
                          label: isBn
                            ? `অল ইউজার (${counts.totalUsers})`
                            : `All Users (${counts.totalUsers})`,
                          activeCls: 'bg-[#0095FF] text-white border-[#0095FF]',
                        },
                        {
                          id: 'pending' as const,
                          label: isBn
                            ? `অ্যাক্টিভ/পেন্ডিং উইথড্র (${counts.usersPending})`
                            : `Active / Pending (${counts.usersPending})`,
                          activeCls: 'bg-[#F5A623] text-[#151824] border-[#F5A623]',
                        },
                        {
                          id: 'failed' as const,
                          label: isBn
                            ? `ফেইল্ড উইথড্রয়াল (${counts.usersFailed})`
                            : `Failed (${counts.usersFailed})`,
                          activeCls: 'bg-[#EC5543] text-white border-[#EC5543]',
                        },
                        {
                          id: 'succeeded' as const,
                          label: isBn
                            ? `সাকসেস উইথড্রয়াল (${counts.usersSucceeded})`
                            : `Succeeded (${counts.usersSucceeded})`,
                          activeCls: 'bg-[#0FAF59] text-white border-[#0FAF59]',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setStatusFilter(opt.id)}
                        className={`h-[34px] px-3 rounded-[6px] border text-[11.5px] font-extrabold cursor-pointer transition-colors ${
                          statusFilter === opt.id
                            ? opt.activeCls
                            : 'bg-[#151824] border-[#2C3348] text-[#9BA3BC] hover:text-white hover:border-[#424C6B]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </header>

          {/* BODY */}
          {view === 'hub' ? (
            /* HUB VIEW: TWO SERVICE CARDS (DEPOSIT SERVICE + WITHDRAWAL SERVICE) */
            <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-8">
              <div className="max-w-[1060px] mx-auto flex flex-col gap-6">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-4">
                    <div className="text-[11px] font-bold text-[#8E96B0] uppercase">
                      {isBn ? 'ফিনান্সিয়াল ইউজার' : 'Financial Users'}
                    </div>
                    <div className="text-[22px] font-extrabold font-mono-num text-white mt-1">
                      {counts.totalUsers}
                    </div>
                  </div>
                  <div className="bg-[#1E2333] border border-[#F5A623]/35 rounded-[8px] p-4">
                    <div className="text-[11px] font-bold text-[#FFC470] uppercase">
                      {isBn ? 'পেন্ডিং রিকোয়েস্ট' : 'Pending Requests'}
                    </div>
                    <div className="text-[22px] font-extrabold font-mono-num text-[#F5A623] mt-1">
                      {counts.reqPending}
                    </div>
                  </div>
                  <div className="bg-[#1E2333] border border-[#0FAF59]/35 rounded-[8px] p-4">
                    <div className="text-[11px] font-bold text-[#2CE07F] uppercase">
                      {isBn ? 'সাকসেস উইথড্র' : 'Succeeded'}
                    </div>
                    <div className="text-[22px] font-extrabold font-mono-num text-[#0FAF59] mt-1">
                      {counts.reqSucceeded}
                    </div>
                  </div>
                  <div className="bg-[#1E2333] border border-[#EC5543]/35 rounded-[8px] p-4">
                    <div className="text-[11px] font-bold text-[#FF8C82] uppercase">
                      {isBn ? 'ফেইল্ড উইথড্র' : 'Failed'}
                    </div>
                    <div className="text-[22px] font-extrabold font-mono-num text-[#EC5543] mt-1">
                      {counts.reqFailed}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {/* Card 1: Deposit Service (Placeholder for upcoming step) */}
                  <div className="bg-[#1E2333]/80 border border-[#2E354B] rounded-[10px] p-6 flex flex-col justify-between gap-5 opacity-85">
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-[54px] h-[54px] rounded-[12px] bg-[#18263A] border border-[#2D4D73] flex items-center justify-center shrink-0">
                          <ArrowDownToLine className="w-6 h-6 text-[#4BB5FF]" />
                        </div>
                        <span className="px-2.5 py-1 rounded-[5px] bg-[#282F44] border border-[#3B4461] text-[#AEB6CC] text-[10.5px] font-extrabold uppercase">
                          {isBn ? 'শীঘ্রই আসছে' : 'Coming Next'}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-[19px] font-extrabold text-white">
                          {isBn ? 'ডিপোজিট সার্ভিস (Deposit Service)' : 'Deposit Service'}
                        </h3>
                        <p className="text-[12.5px] text-[#9BA3BC] mt-1.5 leading-relaxed">
                          {isBn
                            ? 'ইউজারদের ম্যানুয়াল ডিপোজিট রিকোয়েস্ট, পেমেন্ট প্রুফ এবং অটো-ব্যালেন্স অ্যাপ্রুভাল সিস্টেম পরবর্তী ধাপে এই সেকশনে যুক্ত করা হবে।'
                            : 'Manual deposit request verification, payment proof checks, and balance crediting will be added here in the next step.'}
                        </p>
                      </div>
                    </div>

                    <div className="h-[42px] px-4 rounded-[6px] bg-[#252B3E] border border-[#343C54] text-[#8E96B0] text-[12.5px] font-bold flex items-center justify-center">
                      {isBn ? 'উইথড্রয়াল সার্ভিসের পর সেটআপ করা হবে' : 'Scheduled after Withdrawal Service'}
                    </div>
                  </div>

                  {/* Card 2: Withdrawal Service (Active Live Cross-Device Control) */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setView('withdrawal')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setView('withdrawal');
                      }
                    }}
                    className="group bg-[#1E2333] hover:bg-[#242A3E] border border-[#0FAF59]/45 hover:border-[#2CE07F] rounded-[10px] p-6 flex flex-col justify-between gap-5 cursor-pointer transition-all shadow-[0_12px_32px_rgba(0,0,0,0.3)]"
                  >
                    <div className="flex flex-col gap-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="w-[54px] h-[54px] rounded-[12px] bg-[#132920] border border-[#0FAF59]/60 flex items-center justify-center shrink-0">
                          <ArrowUpFromLine className="w-6 h-6 text-[#2CE07F]" />
                        </div>
                        <span className="px-2.5 py-1 rounded-[5px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#2CE07F] text-[10.5px] font-extrabold uppercase">
                          {counts.reqPending > 0
                            ? isBn
                              ? `${counts.reqPending} পেন্ডিং`
                              : `${counts.reqPending} PENDING`
                            : isBn
                            ? 'লাইভ অ্যাক্টিভ'
                            : 'LIVE ACTIVE'}
                        </span>
                      </div>
                      <div>
                        <h3 className="text-[19px] font-extrabold text-white group-hover:text-[#2CE07F] transition-colors">
                          {isBn ? 'উইথড্রয়াল সার্ভিস (Withdrawal Service)' : 'Withdrawal Service'}
                        </h3>
                        <p className="text-[12.5px] text-[#9BA3BC] mt-1.5 leading-relaxed">
                          {isBn
                            ? 'সব ইউজারের গুগল ইমেইল, UID ও ব্যালেন্স দেখুন; রিসেন্ট উইথড্রয়াল হিস্ট্রি (৩ দিন / ৭ দিন / পেন্ডিং) খুলে লাইভ অ্যাপ্রুভ বা ফেইল্ড মার্ক করুন।'
                            : 'Inspect all users with Google Email, UID, and Live Balance. Review recent 3-day / 7-day / active pending withdrawals and verify manually.'}
                        </p>
                      </div>
                    </div>

                    <div className="h-[42px] px-5 rounded-[6px] bg-[#0FAF59] group-hover:bg-[#13C264] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors">
                      <span>{isBn ? 'উইথড্রয়াল সার্ভিস ওপেন করুন' : 'Open Withdrawal Service'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>

                {/* Card 3 (Below Deposit & Withdrawal Service): Admin Financial Access (Super Admin Own Account Only) */}
                {onCreateOwnTransaction && onReviewOwnTransaction && onEditOwnTransaction && (
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setAdminAccessOpen(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setAdminAccessOpen(true);
                      }
                    }}
                    className="group bg-[#1F1A30] hover:bg-[#27203C] border border-[#8F4DFF]/55 hover:border-[#B688FF] rounded-[10px] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5 cursor-pointer transition-all shadow-[0_12px_32px_rgba(0,0,0,0.34)]"
                  >
                    <div className="flex items-start sm:items-center gap-4">
                      <div className="w-[54px] h-[54px] rounded-[12px] bg-[#2D1E47] border border-[#A36BFF]/65 flex items-center justify-center shrink-0">
                        <Wallet className="w-6 h-6 text-[#D8B8FF]" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-[18px] sm:text-[19px] font-extrabold text-white group-hover:text-[#D8B8FF] transition-colors">
                            {isBn
                              ? 'অ্যাডমিন ফিন্যান্সিয়াল অ্যাক্সেস'
                              : 'Admin Financial Access'}
                          </h3>
                          <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/25 border border-[#A36BFF]/50 text-[#E5CEFF] text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{isBn ? 'সুপার অ্যাডমিন অনলি' : 'Super Admin Only'}</span>
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#B4A9C9] mt-1 leading-relaxed">
                          {isBn
                            ? 'শুধু আপনার নিজস্ব অ্যাকাউন্টে ডিপোজিট, উইথড্রয়াল তৈরি, অ্যাপ্রুভ/রিজেক্ট/রিফান্ড এবং ফিনান্সিয়াল হিস্ট্রি এডিট ও সেভ করুন।'
                            : 'Manage your own account deposits, admin withdrawals, manual approve/reject/refund, and full editable financial history.'}
                        </p>
                      </div>
                    </div>

                    <div className="h-[42px] px-5 rounded-[6px] bg-[#8F4DFF] group-hover:bg-[#A065FF] text-white text-[13px] font-extrabold inline-flex items-center justify-center gap-2 shrink-0 transition-colors">
                      <span>
                        {isBn ? 'অ্যাডমিন অ্যাক্সেস ওপেন' : 'Open Admin Access'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : view === 'withdrawal' ? (
            /* WITHDRAWAL SERVICE HUB: SINGLE ENTRY CARD (MATCHES VIP ACCESS "ALL ACTIVE USER" STYLE) */
            <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-8">
              <div className="max-w-[1060px] mx-auto flex flex-col gap-5">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => setView('withdrawalUsers')}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setView('withdrawalUsers');
                    }
                  }}
                  className="group bg-[#212636] hover:bg-[#252B3D] border border-[#2E354B] hover:border-[#0FAF59] rounded-[8px] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 cursor-pointer transition-all shadow-[0_8px_28px_rgba(0,0,0,0.25)]"
                >
                  <div className="flex items-start sm:items-center gap-4">
                    <div className="w-[52px] h-[52px] rounded-[10px] bg-[#132920] border border-[#0FAF59]/65 flex items-center justify-center shrink-0">
                      <Users className="w-6 h-6 text-[#2CE07F]" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[17px] font-extrabold text-white">
                          {isBn ? 'অল ফিনান্সিয়াল সার্ভিস ইউজার' : 'All Financial Service Users'}
                        </h3>
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#F5A623]/18 border border-[#F5A623]/45 text-[#FFC470] text-[10.5px] font-extrabold">
                          {counts.reqPending} {isBn ? 'পেন্ডিং' : 'PENDING'}
                        </span>
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#282F44] text-[#AEB6CC] text-[10.5px] font-bold">
                          {counts.totalUsers} {isBn ? 'ইউজার' : 'USERS'}
                        </span>
                      </div>
                      <p className="text-[12.5px] text-[#9BA3BC] mt-1">
                        {isBn
                          ? 'ক্লিক করলে ফুল-স্ক্রিন ইউজার লিস্ট ওপেন হবে — যারা উইথড্র বা ডিপোজিট রিকোয়েস্ট করেছে শুধু তাদের হিস্ট্রি ও ম্যানুয়াল ভেরিফিকেশন দেখতে পারবেন।'
                          : 'Open full-screen list of users with active or past withdrawal/deposit requests, search by Email/UID, and verify manually.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="px-3 py-2 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                        <div className="text-[10px] font-bold text-[#8E96B0] uppercase">
                          Pending
                        </div>
                        <div className="text-[14px] font-extrabold font-mono-num text-[#F5A623]">
                          {counts.reqPending}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                        <div className="text-[10px] font-bold text-[#8E96B0] uppercase">
                          Success
                        </div>
                        <div className="text-[14px] font-extrabold font-mono-num text-[#2CE07F]">
                          {counts.reqSucceeded}
                        </div>
                      </div>
                      <div className="px-3 py-2 rounded-[6px] bg-[#181C29] border border-[#2C3348]">
                        <div className="text-[10px] font-bold text-[#8E96B0] uppercase">
                          Failed
                        </div>
                        <div className="text-[14px] font-extrabold font-mono-num text-[#FF7A70]">
                          {counts.reqFailed}
                        </div>
                      </div>
                    </div>

                    <div className="h-[42px] px-5 rounded-[6px] bg-[#0FAF59] group-hover:bg-[#13C264] text-white text-[13px] font-extrabold inline-flex items-center gap-2 transition-colors">
                      <span>
                        {isBn ? 'অল ইউজার লিস্ট ওপেন' : 'All Financial Service Users'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            /* ALL FINANCIAL SERVICE USERS LIST (ONLY USERS WITH REQUESTS) */
            <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-6">
              <div className="max-w-[1380px] mx-auto flex flex-col gap-2.5">
                {filteredEntries.length === 0 ? (
                  <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-10 text-center flex flex-col items-center gap-2">
                    <Mail className="w-7 h-7 text-[#6E7792]" />
                    <div className="text-[13.5px] font-bold text-[#9BA3BC]">
                      {isBn
                        ? 'এই সার্চ বা ফিল্টারে এখনো কোনো উইথড্র/ডিপোজিট ইউজার পাওয়া যায়নি।'
                        : 'No users with financial activity found matching your search or filter.'}
                    </div>
                  </div>
                ) : (
                  filteredEntries.map((entry, idx) => {
                    const serialLabel = String(idx + 1).padStart(2, '0');
                    const isExpanded = Boolean(
                      expandedKeys[entry.key] ||
                        (searchQuery.trim() && filteredEntries.length === 1)
                    );
                    const latestReq = entry.requests[0] ?? null;

                    return (
                      <div
                        key={entry.key}
                        className={`bg-[#1E2333] border rounded-[8px] overflow-hidden transition-colors ${
                          entry.pendingCount > 0
                            ? 'border-[#F5A623]/55'
                            : entry.failedCount > 0 && entry.succeededCount === 0
                            ? 'border-[#EC5543]/40'
                            : 'border-[#2E354B]'
                        }`}
                      >
                        {/* SHORT SERIAL ROW */}
                        <div className="px-3.5 sm:px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                              setExpandedKeys((prev) => ({
                                ...prev,
                                [entry.key]: !prev[entry.key],
                              }))
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setExpandedKeys((prev) => ({
                                  ...prev,
                                  [entry.key]: !prev[entry.key],
                                }));
                              }
                            }}
                            className="flex-1 min-w-0 flex items-center gap-3 cursor-pointer group"
                          >
                            {/* Serial */}
                            <div className="w-[34px] h-[34px] rounded-[6px] bg-[#141824] border border-[#2C3348] flex items-center justify-center font-mono-num text-[12px] font-extrabold text-[#9BA3BC] shrink-0">
                              #{serialLabel}
                            </div>

                            {/* Avatar */}
                            <div className="relative shrink-0">
                              <img
                                src={entry.avatarUrl || '/assets/icons/acc_avatar.png'}
                                alt={entry.nickname}
                                className={`w-[38px] h-[38px] rounded-full object-cover border border-[#3B435D] bg-[#161925] ${
                                  entry.avatarUrl ? '' : 'p-1.5 object-contain'
                                }`}
                              />
                              <span
                                className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full border-2 border-[#1E2333] ${
                                  entry.isOnline ? 'bg-[#0FAF59]' : 'bg-[#687089]'
                                }`}
                              />
                            </div>

                            {/* Short Identity: Nickname + Email + UID + Status Counters */}
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[14px] font-extrabold text-white group-hover:text-[#4BB5FF] transition-colors truncate">
                                  {entry.nickname}
                                </span>
                                <span className="px-1.5 py-[1px] rounded-[3px] bg-[#262C3E] text-[#C8D0E4] text-[10px] font-mono-num font-bold">
                                  UID: {entry.accountUid}
                                </span>
                                {entry.isCloudSynced && (
                                  <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#2CE07F] text-[9.5px] font-extrabold uppercase inline-flex items-center gap-0.5">
                                    <Cloud className="w-2.5 h-2.5" />
                                    <span>CLOUD</span>
                                  </span>
                                )}
                                {entry.pendingCount > 0 && (
                                  <span className="px-1.5 py-[1px] rounded-[3px] bg-[#F5A623]/20 border border-[#F5A623]/50 text-[#FFC470] text-[9.5px] font-extrabold">
                                    {entry.pendingCount} PENDING
                                  </span>
                                )}
                                {entry.succeededCount > 0 && (
                                  <span className="px-1.5 py-[1px] rounded-[3px] bg-[#0FAF59]/18 border border-[#0FAF59]/45 text-[#2CE07F] text-[9.5px] font-extrabold">
                                    {entry.succeededCount} OK
                                  </span>
                                )}
                                {entry.failedCount > 0 && (
                                  <span className="px-1.5 py-[1px] rounded-[3px] bg-[#EC5543]/18 border border-[#EC5543]/45 text-[#FF8C82] text-[9.5px] font-extrabold">
                                    {entry.failedCount} FAILED
                                  </span>
                                )}
                              </div>
                              <div className="text-[12px] font-semibold text-[#9BA3BC] truncate mt-0.5">
                                {entry.email}
                                {latestReq && (
                                  <span className="text-[#6F7894]">
                                    {' '}
                                    • Latest: {latestReq.method}{' '}
                                    {formatMoney(latestReq.amount, latestReq.currency)} (
                                    {latestReq.dateStr})
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Live Balance Summary */}
                            <div className="hidden sm:flex items-center gap-3 shrink-0 pr-1">
                              <div className="text-right">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Live Balance
                                </div>
                                <div className="text-[13px] font-extrabold font-mono-num text-[#2CE07F]">
                                  {formatMoney(entry.liveBalance, entry.currency)}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* RIGHT-SIDE USER OPTION BUTTONS */}
                          <div className="flex flex-wrap items-center gap-2 shrink-0 xl:border-l xl:border-[#2C3348] xl:pl-3">
                            {/* Option 1: Recent Withdrawal History */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenHistory(entry);
                              }}
                              className={`h-[34px] px-3 rounded-[6px] border text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                                entry.pendingCount > 0
                                  ? 'bg-[#F5A623] hover:bg-[#FFB43A] border-[#F5A623] text-[#151824]'
                                  : 'bg-[#182235] hover:bg-[#1E2D47] border-[#2D456B] text-[#7BC4FF]'
                              }`}
                            >
                              <History className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {isBn ? 'রিসেন্ট উইথড্রল হিস্ট্রি' : 'Recent Withdrawal History'}
                                {entry.requests.length > 0 ? ` (${entry.requests.length})` : ''}
                              </span>
                            </button>

                            {/* Expand Details Button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedKeys((prev) => ({
                                  ...prev,
                                  [entry.key]: !prev[entry.key],
                                }));
                              }}
                              className={`h-[34px] px-3 rounded-[6px] border text-[11.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                isExpanded
                                  ? 'bg-[#0095FF]/18 border-[#0095FF]/55 text-[#4BB5FF]'
                                  : 'bg-[#141824] hover:bg-[#23293B] border-[#2C3348] text-[#9BA3BC] hover:text-white'
                              }`}
                            >
                              <span>
                                {isExpanded
                                  ? isBn
                                    ? 'কম দেখুন'
                                    : 'Hide Info'
                                  : isBn
                                  ? 'ডিটেইলস'
                                  : 'Details'}
                              </span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* EXPANDED FULL INFORMATION PANEL */}
                        {isExpanded && (
                          <div className="px-4 pb-4 pt-3 border-t border-[#2A3044] bg-[#161925] flex flex-col gap-3">
                            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-[12px]">
                              <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Google Email
                                </div>
                                <div className="font-semibold text-white truncate mt-0.5">
                                  {entry.email}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Trader UID
                                </div>
                                <div className="font-mono-num font-bold text-[#C8D0E4] truncate mt-0.5">
                                  {entry.accountUid}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Live Balance
                                </div>
                                <div className="text-[13.5px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                                  {formatMoney(entry.liveBalance, entry.currency)}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Pending Total
                                </div>
                                <div className="text-[13.5px] font-extrabold font-mono-num text-[#F5A623] mt-0.5">
                                  {formatMoney(entry.pendingTotal, entry.currency)}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Succeeded Total
                                </div>
                                <div className="text-[13.5px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                                  {formatMoney(entry.succeededTotal, entry.currency)}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1E2333] border border-[#2A3044]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Full Name / Country
                                </div>
                                <div className="font-bold text-white truncate mt-0.5">
                                  {`${entry.firstName} ${entry.lastName}`.trim() || entry.country}
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* =================================================================
              LARGE MODAL: RECENT WITHDRAWAL HISTORY & MANUAL VERIFICATION
              ================================================================= */}
          <AnimatePresence>
            {activeHistoryUser && (
              <div
                className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6"
                onClick={() => {
                  setHistoryUserKey(null);
                  setModalFeedback(null);
                }}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-[960px] max-h-[88vh] rounded-[10px] bg-[#1B2030] border border-[#323B56] shadow-[0_28px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden text-white"
                >
                  {/* Modal Header */}
                  <div className="shrink-0 px-5 py-4 bg-[#151824] border-b border-[#2C3348] flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <History className="w-5 h-5 text-[#4BB5FF] shrink-0" />
                        <h3 className="text-[16px] sm:text-[17px] font-extrabold text-white truncate">
                          {isBn ? 'রিসেন্ট উইথড্রল হিস্ট্রি' : 'Recent Withdrawal History'} —{' '}
                          {activeHistoryUser.nickname}
                        </h3>
                      </div>
                      <div className="text-[12px] text-[#9BA3BC] mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>{activeHistoryUser.email}</span>
                        <span className="font-mono-num text-[#C8D0E4]">
                          UID: {activeHistoryUser.accountUid}
                        </span>
                        <span className="font-mono-num font-bold text-[#2CE07F]">
                          Live: {formatMoney(activeHistoryUser.liveBalance, activeHistoryUser.currency)}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setHistoryUserKey(null);
                        setModalFeedback(null);
                      }}
                      className="w-[34px] h-[34px] rounded-[7px] bg-[#252B3E] hover:bg-[#EC5543]/25 border border-[#38415E] text-[#C8D0E4] hover:text-[#FF8C82] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Range / Status Tabs: Active Pending, Last 3 Days, Last 7 Days, All */}
                  <div className="shrink-0 px-5 py-3 bg-[#171B29] border-b border-[#2A3044] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          {
                            id: 'pending' as const,
                            label: isBn
                              ? `পেন্ডিং (${activeHistoryUser.pendingCount})`
                              : `Active Pending (${activeHistoryUser.pendingCount})`,
                          },
                          {
                            id: '3d' as const,
                            label: isBn ? 'শেষ ৩ দিন' : 'Last 3 Days',
                          },
                          {
                            id: '7d' as const,
                            label: isBn ? 'শেষ ৭ দিন' : 'Last 7 Days',
                          },
                          {
                            id: 'all' as const,
                            label: isBn
                              ? `সব (${activeHistoryUser.requests.length})`
                              : `All (${activeHistoryUser.requests.length})`,
                          },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHistoryTab(tab.id)}
                          className={`h-[32px] px-3 rounded-[5px] text-[11.5px] font-extrabold border cursor-pointer transition-colors ${
                            historyTab === tab.id
                              ? tab.id === 'pending'
                                ? 'bg-[#F5A623] border-[#F5A623] text-[#151824]'
                                : 'bg-[#0095FF] border-[#0095FF] text-white'
                              : 'bg-[#1E2333] border-[#2E354B] text-[#9BA3BC] hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div className="text-[11px] font-semibold text-[#8E96B0]">
                      {visibleHistoryRequests.length}{' '}
                      {isBn ? 'টি রেকর্ড দেখানো হচ্ছে' : 'records shown'}
                    </div>
                  </div>

                  {/* Inline Feedback */}
                  {modalFeedback && (
                    <div
                      className={`shrink-0 mx-5 mt-3 px-3.5 py-2.5 rounded-[6px] border text-[12px] font-semibold ${
                        modalFeedback.ok
                          ? 'bg-[#0FAF59]/12 border-[#0FAF59]/45 text-[#2CE07F]'
                          : 'bg-[#EC5543]/15 border-[#EC5543]/45 text-[#FF8C82]'
                      }`}
                    >
                      {modalFeedback.msg}
                    </div>
                  )}

                  {/* Withdrawal Requests List */}
                  <div className="flex-1 overflow-y-auto dark-scroll p-5 flex flex-col gap-3">
                    {visibleHistoryRequests.length === 0 ? (
                      <div className="py-12 text-center bg-[#151824] border border-[#2A3044] rounded-[8px] flex flex-col items-center gap-2">
                        <Clock className="w-7 h-7 text-[#6B7490]" />
                        <div className="text-[13px] font-bold text-[#9BA3BC]">
                          {isBn
                            ? 'এই সময়ের মধ্যে কোনো উইথড্রয়াল রিকোয়েস্ট পাওয়া যায়নি।'
                            : 'No withdrawal requests found in this range.'}
                        </div>
                      </div>
                    ) : (
                      visibleHistoryRequests.map((req) => {
                        const iconMeta = PAYMENT_ICON_MAP[req.methodId];
                        const isBusy = savingReqId === req.requestId;
                        const noteVal = noteDrafts[req.requestId] ?? req.adminNote ?? '';

                        return (
                          <div
                            key={req.requestId}
                            className={`rounded-[8px] border p-4 bg-[#141824] flex flex-col gap-3 ${
                              req.status === 'pending'
                                ? 'border-[#F5A623]/55'
                                : req.status === 'succeeded'
                                ? 'border-[#0FAF59]/40'
                                : 'border-[#EC5543]/40'
                            }`}
                          >
                            {/* Top Row: ID, Method, Amount, Status */}
                            <div className="flex flex-wrap items-center justify-between gap-3 pb-2.5 border-b border-[#262C3E]">
                              <div className="flex items-center gap-3 min-w-0">
                                {iconMeta ? (
                                  <span
                                    className={`shrink-0 flex items-center justify-center rounded-[5px] bg-[#22283A] border border-[#323A52] p-1 ${
                                      iconMeta.wide ? 'w-[40px] h-[28px]' : 'w-[30px] h-[30px]'
                                    }`}
                                  >
                                    <img
                                      src={iconMeta.src}
                                      alt={req.method}
                                      className="max-w-full max-h-full object-contain"
                                    />
                                  </span>
                                ) : (
                                  <Wallet className="w-5 h-5 text-[#4BB5FF] shrink-0" />
                                )}
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="text-[14px] font-extrabold text-white">
                                      {req.method}
                                    </span>
                                    <span className="px-1.5 py-[1px] rounded bg-[#23293B] text-[10.5px] font-mono-num font-bold text-[#B6BED4]">
                                      #{req.requestId}
                                    </span>
                                  </div>
                                  <div className="text-[11.5px] text-[#8E96B0] tabular-nums mt-0.5">
                                    {req.dateStr} • {req.timeStr}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-3">
                                <span className="text-[17px] font-extrabold font-mono-num text-white">
                                  {formatMoney(req.amount, req.currency)}
                                </span>
                                <span
                                  className={`px-2.5 py-1 rounded-[5px] text-[11px] font-extrabold inline-flex items-center gap-1.5 border ${
                                    req.status === 'succeeded'
                                      ? 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]'
                                      : req.status === 'failed'
                                      ? 'bg-[#EC5543]/18 border-[#EC5543]/50 text-[#FF8C82]'
                                      : 'bg-[#F5A623]/18 border-[#F5A623]/55 text-[#FFC470]'
                                  }`}
                                >
                                  {req.status === 'succeeded' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  ) : req.status === 'failed' ? (
                                    <XCircle className="w-3.5 h-3.5" />
                                  ) : (
                                    <Clock className="w-3.5 h-3.5" />
                                  )}
                                  <span>
                                    {req.status === 'succeeded'
                                      ? 'Succeeded'
                                      : req.status === 'failed'
                                      ? 'Failed'
                                      : 'Pending'}
                                  </span>
                                </span>
                                {req.refunded && (
                                  <span className="px-2 py-1 rounded-[5px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#4BB5FF] text-[10.5px] font-extrabold">
                                    Refunded
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Recipient Details Grid */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[12px]">
                              <div className="px-3 py-2 rounded-[5px] bg-[#1B2030] border border-[#282F44]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Recipient Name
                                </div>
                                <div className="font-bold text-white mt-0.5 truncate">
                                  {req.firstName} {req.lastName}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[5px] bg-[#1B2030] border border-[#282F44]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Receive Type
                                </div>
                                <div className="font-bold text-[#C8D0E4] mt-0.5 truncate">
                                  {req.receiveType}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[5px] bg-[#1B2030] border border-[#282F44] flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                    Account / Wallet Details
                                  </div>
                                  <div className="font-mono-num font-bold text-[#4BB5FF] mt-0.5 truncate">
                                    {req.accountDetails || 'Not provided'}
                                  </div>
                                </div>
                                {req.accountDetails && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopyText(req.requestId, req.accountDetails)}
                                    className="p-1.5 rounded bg-[#262D42] hover:bg-[#343E59] text-[#C8D0E4] cursor-pointer shrink-0"
                                    title="Copy account details"
                                  >
                                    {copiedId === req.requestId ? (
                                      <Check className="w-3.5 h-3.5 text-[#2CE07F]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Admin Note + Manual Verification Action Buttons */}
                            <div className="flex flex-col lg:flex-row lg:items-center gap-2.5 pt-1">
                              <input
                                type="text"
                                maxLength={300}
                                value={noteVal}
                                onChange={(e) =>
                                  setNoteDrafts((prev) => ({
                                    ...prev,
                                    [req.requestId]: e.target.value,
                                  }))
                                }
                                placeholder={
                                  isBn
                                    ? 'ঐচ্ছিক অ্যাডমিন নোট লিখুন (যেমন: পেমেন্ট পাঠানো হয়েছে / ভুল নাম্বার)...'
                                    : 'Optional review note (e.g. Sent via Binance Pay / Invalid ID)...'
                                }
                                className="flex-1 h-[36px] px-3 rounded-[5px] bg-[#1B2030] border border-[#2E364D] focus:border-[#0095FF] text-[12px] text-white placeholder-[#5B6480] focus:outline-none"
                              />

                              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                {req.status !== 'succeeded' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleReviewClick(req, 'succeeded', false)}
                                    className="h-[36px] px-3.5 rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-55 text-white text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{isBn ? 'অ্যাপ্রুভ (Succeeded)' : 'Approve'}</span>
                                  </button>
                                )}

                                {req.status !== 'failed' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() => void handleReviewClick(req, 'failed', false)}
                                      className="h-[36px] px-3 rounded-[5px] bg-[#2E181B] hover:bg-[#3F2024] border border-[#EC5543]/60 disabled:opacity-55 text-[#FF8C82] text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>{isBn ? 'ফেইল্ড' : 'Reject'}</span>
                                    </button>
                                    {!req.refunded && (
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => void handleReviewClick(req, 'failed', true)}
                                        className="h-[36px] px-3 rounded-[5px] bg-[#EC5543] hover:bg-[#F56554] disabled:opacity-55 text-white text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                      >
                                        <RotateCcw className="w-3.5 h-3.5" />
                                        <span>
                                          {isBn ? 'ফেইল্ড + রিফান্ড' : 'Reject & Refund'}
                                        </span>
                                      </button>
                                    )}
                                  </>
                                )}

                                {req.status !== 'pending' && (
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => void handleReviewClick(req, 'pending', false)}
                                    className="h-[36px] px-2.5 rounded-[5px] bg-[#252B3E] hover:bg-[#323A52] border border-[#3B4461] disabled:opacity-55 text-[#C8D0E4] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>{isBn ? 'পেন্ডিং' : 'Pending'}</span>
                                  </button>
                                )}
                              </div>
                            </div>

                            {req.reviewedByEmail && (
                              <div className="text-[11px] text-[#7F88A3] pt-0.5">
                                {isBn ? 'রিভিউ করেছেন: ' : 'Reviewed by '}
                                <span className="text-[#B6BED4] font-semibold">
                                  {req.reviewedByEmail}
                                </span>
                                {req.reviewedAtMs ? ` • ${formatReviewedTime(req.reviewedAtMs)}` : ''}
                                {req.adminNote ? ` • Note: ${req.adminNote}` : ''}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </motion.div>
              </div>
            )}
          </AnimatePresence>

          {onCreateOwnTransaction && onReviewOwnTransaction && onEditOwnTransaction && (
            <AdminFinancialAccessOverlay
              open={adminAccessOpen}
              isBn={isBn}
              ownAccountId={ownAccountId}
              ownAccountEmail={ownAccountEmail}
              ownCurrency={ownCurrency}
              ownLiveBalance={ownLiveBalance}
              ownTransactions={ownTransactions}
              onClose={() => setAdminAccessOpen(false)}
              onCreateTransaction={onCreateOwnTransaction}
              onReviewTransaction={onReviewOwnTransaction}
              onEditTransaction={onEditOwnTransaction}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
