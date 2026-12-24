import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BadgeDollarSign,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Cloud,
  Copy,
  HandCoins,
  Percent,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  User,
  UserCheck,
  UserX,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { CurrencyCode, ManagedUserRecord } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import {
  AdvanceFeeStatus,
  CloudWithdrawalRequest,
  WithdrawalRequestStatus,
} from '../firebase';
import {
  calculateWithdrawalFee,
  formatCurrencyFull,
  WITHDRAWAL_FEE_PERCENT,
} from '../utils/withdrawalFee';
import { WithdrawalFeeBadge } from './WithdrawalFeeBadge';

type FeeSubTab = null | 'pendingFees' | 'getFee' | 'paidUsers' | 'unpaidUsers';

export interface WithdrawalFeeOverlayProps {
  open: boolean;
  isCloudAdminConnected: boolean;
  cloudAuthEmail: string | null;
  managedUsers: ManagedUserRecord[];
  withdrawalRequests: CloudWithdrawalRequest[];
  rulesPending?: boolean;
  onClose: () => void;
  onConnectCloudAdmin?: () => Promise<boolean>;
  onReviewWithdrawal?: (
    request: CloudWithdrawalRequest,
    nextStatus: WithdrawalRequestStatus,
    options?: { adminNote?: string; refundLiveBalance?: boolean }
  ) => Promise<{ ok: boolean; message: string }>;
  onUpdateAdvanceFeeStatus?: (
    request: CloudWithdrawalRequest,
    nextFeeStatus: AdvanceFeeStatus,
    options?: { feeAmount?: number; feePaymentMethod?: string; adminNote?: string }
  ) => Promise<{ ok: boolean; message: string }>;
}

const MODAL_TRANSITION = { duration: 0.2, ease: 'easeOut' as const };

function getCurrencySymbol(currency: string): string {
  const mapped = currency === 'USDT' || currency === 'USDC' ? 'USD' : currency;
  return getCurrencyConfig(mapped as CurrencyCode)?.symbol || '$';
}

function formatDateTimeMs(ms?: number): string {
  if (!ms || !Number.isFinite(ms)) return '—';
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

function getAdvanceFeeBadgeMeta(status?: AdvanceFeeStatus): {
  label: string;
  className: string;
} {
  switch (status) {
    case 'requested':
      return {
        label: 'Pay Fee On',
        className: 'bg-[#0095FF]/18 border-[#0095FF]/55 text-[#5CC2FF]',
      };
    case 'submitted':
      return {
        label: 'Fee Submitted',
        className: 'bg-[#F5A623]/20 border-[#F5A623]/55 text-[#FFC470]',
      };
    case 'approved':
      return {
        label: 'Fee Paid • 3h',
        className: 'bg-[#0FAF59]/18 border-[#0FAF59]/55 text-[#2CE07F]',
      };
    case 'rejected_unpaid':
      return {
        label: 'Fee Rejected (Unpaid)',
        className: 'bg-[#EC5543]/18 border-[#EC5543]/55 text-[#FF8C82]',
      };
    default:
      return {
        label: 'Standard 10% Deduct',
        className: 'bg-[#2A3147] border-[#3A435E] text-[#AEB6CC]',
      };
  }
}

export const WithdrawalFeeOverlay: React.FC<WithdrawalFeeOverlayProps> = ({
  open,
  isCloudAdminConnected,
  cloudAuthEmail,
  managedUsers,
  withdrawalRequests,
  rulesPending = false,
  onClose,
  onConnectCloudAdmin,
  onReviewWithdrawal,
  onUpdateAdvanceFeeStatus,
}) => {
  const [activeTab, setActiveTab] = useState<FeeSubTab>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedReqId, setExpandedReqId] = useState<string | null>(null);
  const [controlPanelReqId, setControlPanelReqId] = useState<string | null>(null);
  const [savingReqId, setSavingReqId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectingCloud, setConnectingCloud] = useState(false);
  const [paidFilter, setPaidFilter] = useState<'submitted' | 'approved' | 'all'>('submitted');
  const [unpaidFilter, setUnpaidFilter] = useState<'all' | 'rejected' | 'requested'>('all');

  useEffect(() => {
    if (!open) return;
    setActiveTab(null);
    setSearchQuery('');
    setExpandedReqId(null);
    setControlPanelReqId(null);
    setFeedback(null);
    setPaidFilter('submitted');
    setUnpaidFilter('all');
  }, [open]);

  useEffect(() => {
    setSearchQuery('');
    setExpandedReqId(null);
    setControlPanelReqId(null);
    setFeedback(null);
  }, [activeTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (activeTab) {
        setActiveTab(null);
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeTab, onClose]);

  const userLookup = useMemo(() => {
    const byUid = new Map<string, ManagedUserRecord>();
    const byOwnerUid = new Map<string, ManagedUserRecord>();
    const byEmail = new Map<string, ManagedUserRecord>();
    for (const u of managedUsers) {
      if (u.uid) byUid.set(u.uid, u);
      if (u.cloudOwnerUid) byOwnerUid.set(u.cloudOwnerUid, u);
      if (u.email) byEmail.set(u.email.trim().toLowerCase(), u);
    }
    return { byUid, byOwnerUid, byEmail };
  }, [managedUsers]);

  const findUserForReq = (req: CloudWithdrawalRequest): ManagedUserRecord | undefined =>
    userLookup.byUid.get(req.accountUid) ||
    (req.ownerUid ? userLookup.byOwnerUid.get(req.ownerUid) : undefined) ||
    (req.userEmail ? userLookup.byEmail.get(req.userEmail.trim().toLowerCase()) : undefined);

  const pendingRequests = useMemo(
    () =>
      [...withdrawalRequests]
        .filter((r) => r.status === 'pending')
        .sort((a, b) => (b.createdAtMs || 0) - (a.createdAtMs || 0)),
    [withdrawalRequests]
  );

  const paidSubmittedRequests = useMemo(
    () =>
      [...withdrawalRequests]
        .filter((r) => r.advanceFeeStatus === 'submitted')
        .sort(
          (a, b) =>
            (b.feeSubmittedAtMs || b.updatedAtMs || b.createdAtMs || 0) -
            (a.feeSubmittedAtMs || a.updatedAtMs || a.createdAtMs || 0)
        ),
    [withdrawalRequests]
  );

  const paidApprovedRequests = useMemo(
    () =>
      [...withdrawalRequests]
        .filter((r) => r.advanceFeeStatus === 'approved')
        .sort(
          (a, b) =>
            (b.feeReviewedAtMs || b.feeSubmittedAtMs || b.createdAtMs || 0) -
            (a.feeReviewedAtMs || a.feeSubmittedAtMs || a.createdAtMs || 0)
        ),
    [withdrawalRequests]
  );

  const unpaidRejectedRequests = useMemo(
    () =>
      [...withdrawalRequests]
        .filter((r) => r.advanceFeeStatus === 'rejected_unpaid')
        .sort(
          (a, b) =>
            (b.feeReviewedAtMs || b.feeRequestedAtMs || b.createdAtMs || 0) -
            (a.feeReviewedAtMs || a.feeRequestedAtMs || a.createdAtMs || 0)
        ),
    [withdrawalRequests]
  );

  const unpaidRequestedRequests = useMemo(
    () =>
      [...withdrawalRequests]
        .filter((r) => r.status === 'pending' && r.advanceFeeStatus === 'requested')
        .sort(
          (a, b) =>
            (b.feeRequestedAtMs || b.createdAtMs || 0) -
            (a.feeRequestedAtMs || a.createdAtMs || 0)
        ),
    [withdrawalRequests]
  );

  const feeStats = useMemo(() => {
    let pendingGross = 0;
    let pendingFee = 0;
    let pendingNet = 0;
    let totalCollectedFee = 0;

    for (const r of withdrawalRequests) {
      const b = calculateWithdrawalFee(r.amount, WITHDRAWAL_FEE_PERCENT);
      if (r.status === 'pending') {
        pendingGross += b.requestedAmount;
        pendingFee += b.feeAmount;
        pendingNet += b.netReceiveAmount;
      } else if (r.status === 'succeeded') {
        totalCollectedFee += b.feeAmount;
      }
      if (r.status !== 'succeeded' && r.advanceFeeStatus === 'approved') {
        totalCollectedFee += b.feeAmount;
      }
    }
    return {
      pendingGross: Number(pendingGross.toFixed(2)),
      pendingFee: Number(pendingFee.toFixed(2)),
      pendingNet: Number(pendingNet.toFixed(2)),
      totalCollectedFee: Number(totalCollectedFee.toFixed(2)),
    };
  }, [withdrawalRequests]);

  const matchesSearch = (req: CloudWithdrawalRequest): boolean => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    const u = findUserForReq(req);
    const hay = [
      req.requestId,
      req.accountUid,
      req.userEmail,
      req.firstName,
      req.lastName,
      req.method,
      req.receiveType,
      req.accountDetails,
      req.feeOrderId || '',
      req.feeTrxId || '',
      req.feePayerUid || '',
      u?.nickname || '',
    ]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  };

  const filteredPending = useMemo(
    () => pendingRequests.filter(matchesSearch),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pendingRequests, searchQuery, userLookup]
  );

  const filteredPaidList = useMemo(() => {
    const base =
      paidFilter === 'submitted'
        ? paidSubmittedRequests
        : paidFilter === 'approved'
        ? paidApprovedRequests
        : [...paidSubmittedRequests, ...paidApprovedRequests].sort(
            (a, b) =>
              (b.feeSubmittedAtMs || b.feeReviewedAtMs || 0) -
              (a.feeSubmittedAtMs || a.feeReviewedAtMs || 0)
          );
    return base.filter(matchesSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paidFilter, paidSubmittedRequests, paidApprovedRequests, searchQuery, userLookup]);

  const filteredUnpaidList = useMemo(() => {
    const base =
      unpaidFilter === 'rejected'
        ? unpaidRejectedRequests
        : unpaidFilter === 'requested'
        ? unpaidRequestedRequests
        : [...unpaidRejectedRequests, ...unpaidRequestedRequests].sort(
            (a, b) =>
              (b.feeReviewedAtMs || b.feeRequestedAtMs || b.createdAtMs || 0) -
              (a.feeReviewedAtMs || a.feeRequestedAtMs || a.createdAtMs || 0)
          );
    return base.filter(matchesSearch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unpaidFilter, unpaidRejectedRequests, unpaidRequestedRequests, searchQuery, userLookup]);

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
    if (!onReviewWithdrawal) return;
    setSavingReqId(req.requestId);
    setFeedback(null);
    try {
      const breakdown = calculateWithdrawalFee(req.amount, WITHDRAWAL_FEE_PERCENT);
      const isAdvanceApproved = req.advanceFeeStatus === 'approved';
      const sym = getCurrencySymbol(req.currency);
      const res = await onReviewWithdrawal(req, nextStatus, {
        adminNote:
          nextStatus === 'succeeded'
            ? isAdvanceApproved
              ? `Advance fee already paid — full payout ${formatCurrencyFull(breakdown.requestedAmount, sym)} completed`
              : `10% fee (${formatCurrencyFull(breakdown.feeAmount, sym)}) deducted — net payout ${formatCurrencyFull(breakdown.netReceiveAmount, sym)}`
            : req.adminNote,
        refundLiveBalance,
      });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setSavingReqId(null);
    }
  };

  const handleFeeStatusAction = async (
    req: CloudWithdrawalRequest,
    nextFeeStatus: AdvanceFeeStatus,
    adminNote?: string
  ) => {
    if (!onUpdateAdvanceFeeStatus) {
      setFeedback({ ok: false, msg: 'Advance fee handler is not connected yet.' });
      return;
    }
    setSavingReqId(req.requestId);
    setFeedback(null);
    try {
      const breakdown = calculateWithdrawalFee(req.amount, WITHDRAWAL_FEE_PERCENT);
      const res = await onUpdateAdvanceFeeStatus(req, nextFeeStatus, {
        feeAmount: breakdown.feeAmount,
        feePaymentMethod: req.method,
        adminNote,
      });
      setFeedback({ ok: res.ok, msg: res.message });
    } finally {
      setSavingReqId(null);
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

  const renderUserIdentityHeader = (req: CloudWithdrawalRequest, idx: number) => {
    const matchedUser = findUserForReq(req);
    const fullName =
      `${req.firstName || matchedUser?.firstName || ''} ${req.lastName || matchedUser?.lastName || ''}`.trim() ||
      matchedUser?.nickname ||
      `#${req.accountUid}`;
    const feeMeta = getAdvanceFeeBadgeMeta(req.advanceFeeStatus);

    return (
      <div className="flex items-center gap-3 min-w-0 flex-1">
        <span className="w-[26px] h-[26px] rounded-[6px] bg-[#141824] border border-[#2B3247] text-[11px] font-mono-num font-extrabold text-[#9BA3BC] flex items-center justify-center shrink-0">
          {idx + 1}
        </span>
        <div className="w-[38px] h-[38px] rounded-full bg-[#242B3E] border border-[#343E59] flex items-center justify-center shrink-0">
          {matchedUser?.avatarUrl ? (
            <img
              src={matchedUser.avatarUrl}
              alt={fullName}
              className="w-full h-full object-cover rounded-full"
            />
          ) : (
            <User className="w-4 h-4 text-[#FFC470]" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13.5px] font-extrabold text-white truncate">{fullName}</span>
            <span className="text-[11px] font-mono-num text-[#8E96B0]">#{req.requestId}</span>
            <span
              className={`inline-flex items-center gap-1 px-2 py-[1px] rounded-[4px] border text-[10px] font-extrabold uppercase ${feeMeta.className}`}
            >
              {feeMeta.label}
            </span>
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
    );
  };

  const renderFeedbackBanner = () =>
    feedback ? (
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
    ) : null;

  const renderSubViewShell = (
    title: string,
    subtitle: string,
    icon: React.ReactNode,
    iconWrapClass: string,
    searchPlaceholder: string,
    content: React.ReactNode
  ) => (
    <motion.div
      key={`subtab-${activeTab}`}
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 10 }}
      transition={MODAL_TRANSITION}
      className="fixed inset-0 z-[118] bg-[#151824] flex flex-col overflow-hidden"
    >
      <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
        <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-[38px] h-[38px] rounded-[8px] border flex items-center justify-center shrink-0 ${iconWrapClass}`}
            >
              {icon}
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                {title}
              </h2>
              <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab(null)}
            aria-label="Back to Withdrawal Fee"
            className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6">
        <div className="max-w-[1320px] mx-auto flex flex-col gap-4 pb-8">
          <div className="relative">
            <Search className="w-4 h-4 text-[#7D859F] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full h-[42px] pl-10 pr-4 rounded-[8px] bg-[#1D2231] border border-[#2F3750] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5F6882] focus:outline-none"
            />
          </div>

          {renderFeedbackBanner()}
          {content}
        </div>
      </div>
    </motion.div>
  );

  const renderCopyableIdChip = (label: string, value: string, copyKey: string, accentClass: string) => (
    <div className={`px-3 py-2 rounded-[7px] border flex items-center justify-between gap-2 min-w-0 ${accentClass}`}>
      <div className="min-w-0">
        <div className="text-[9.5px] font-bold uppercase text-[#8E96B0]">{label}</div>
        <div className="text-[12px] font-mono-num font-extrabold text-white break-all">{value}</div>
      </div>
      <button
        type="button"
        onClick={() => handleCopy(copyKey, value)}
        className="px-2 py-1 rounded-[5px] bg-[#252B3E] hover:bg-[#323A54] text-[#D2D8E8] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
      >
        {copiedId === copyKey ? (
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
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="withdrawal-fee-hub"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={MODAL_TRANSITION}
          className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden select-none"
        >
          {/* Main Header */}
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
                aria-label="Close Withdrawal Fee"
                className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Main Hub Body */}
          <div className="flex-1 min-h-0 overflow-y-auto dark-scroll overscroll-contain px-3.5 py-4 sm:p-6">
            <div className="max-w-[1320px] mx-auto flex flex-col gap-4 sm:gap-5 pb-8">
              <section className="bg-[#212636] border border-[#2E354B] rounded-[10px] p-4 sm:p-6 flex flex-col gap-4 sm:gap-5 shadow-[0_10px_30px_rgba(0,0,0,0.28)]">
                <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 pb-4 border-b border-[#2C3348]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-[17px] sm:text-[19px] font-extrabold text-white leading-snug">
                        Withdrawal Fee Control
                      </h1>
                      <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase">
                        Super Admin
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-[2px] rounded-[4px] bg-[#F5A623]/18 border border-[#F5A623]/55 text-[#FFC470] text-[10px] font-extrabold uppercase">
                        <Percent className="w-3 h-3" />
                        {WITHDRAWAL_FEE_PERCENT}% Fixed Commission
                      </span>
                    </div>
                    <p className="text-[12px] text-[#8E96B0] mt-0.5 leading-relaxed">
                      Control the 10% withdrawal commission, enable advance fee payments (<strong className="text-white">Get Fee</strong>), verify submitted proofs (<strong className="text-[#2CE07F]">Paid User</strong>), and follow up with unpaid accounts (<strong className="text-[#FF8C82]">Unpaid User</strong>).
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
                      Updated Firestore security rules are ready in the project. Publish them in Firebase Console so both admins and users can sync advance fee payment actions.
                    </span>
                  </div>
                )}

                {/* Overview KPI Row */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div className="px-4 py-3 rounded-[8px] bg-[#181C29] border border-[#2C3348]">
                    <div className="text-[10.5px] font-bold uppercase text-[#FFC470]">
                      Pending Fee ({WITHDRAWAL_FEE_PERCENT}%)
                    </div>
                    <div className="text-[18px] font-extrabold font-mono-num text-white mt-0.5">
                      {formatCurrencyFull(feeStats.pendingFee, '$')}
                    </div>
                    <div className="text-[11px] text-[#8E96B0] mt-0.5">
                      From {formatCurrencyFull(feeStats.pendingGross, '$')} requested
                    </div>
                  </div>
                  <div className="px-4 py-3 rounded-[8px] bg-[#181C29] border border-[#2C3348]">
                    <div className="text-[10.5px] font-bold uppercase text-[#5CC2FF]">
                      Awaiting Fee Pay
                    </div>
                    <div className="text-[18px] font-extrabold font-mono-num text-[#5CC2FF] mt-0.5">
                      {unpaidRequestedRequests.length}
                    </div>
                    <div className="text-[11px] text-[#8E96B0] mt-0.5">
                      Get Fee enabled for users
                    </div>
                  </div>
                  <div className="px-4 py-3 rounded-[8px] bg-[#181C29] border border-[#2C3348]">
                    <div className="text-[10.5px] font-bold uppercase text-[#2CE07F]">
                      Paid Verification Queue
                    </div>
                    <div className="text-[18px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                      {paidSubmittedRequests.length}
                    </div>
                    <div className="text-[11px] text-[#8E96B0] mt-0.5">
                      {paidApprovedRequests.length} approved (3h payout)
                    </div>
                  </div>
                  <div className="px-4 py-3 rounded-[8px] bg-[#181C29] border border-[#2C3348]">
                    <div className="text-[10.5px] font-bold uppercase text-[#FF8C82]">
                      Unpaid / Rejected
                    </div>
                    <div className="text-[18px] font-extrabold font-mono-num text-[#FF8C82] mt-0.5">
                      {unpaidRejectedRequests.length + unpaidRequestedRequests.length}
                    </div>
                    <div className="text-[11px] text-[#8E96B0] mt-0.5">
                      {unpaidRejectedRequests.length} rejected proofs
                    </div>
                  </div>
                </div>

                {/* 4 Box Buttons Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                  {/* BOX 1: PENDING WITHDRAWAL FEE */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('pendingFees')}
                    className="group min-h-[88px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#F5A623]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#2B2214] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                        <Clock className="w-[18px] h-[18px] text-[#FFC470]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                          PENDING WITHDRAWAL FEE
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          {pendingRequests.length} pending &bull; {formatCurrencyFull(feeStats.pendingFee, '$')} fee
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FFC470] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 2: GET FEE */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('getFee')}
                    className="group min-h-[88px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0095FF]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                        <HandCoins className="w-[18px] h-[18px] text-[#5CC2FF]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                            Get Fee
                          </span>
                          <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/18 border border-[#0095FF]/45 text-[#5CC2FF] text-[10px] font-extrabold font-mono-num shrink-0">
                            {unpaidRequestedRequests.length} ON
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                          Enable advance fee &amp; switch user Cancel &rarr; Pay Fee
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#5CC2FF] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 3: PAID USER */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('paidUsers')}
                    className="group min-h-[88px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#0FAF59]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#132920] border border-[#0FAF59]/55 flex items-center justify-center shrink-0">
                        <UserCheck className="w-[18px] h-[18px] text-[#2CE07F]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                            Paid User
                          </span>
                          {paidSubmittedRequests.length > 0 && (
                            <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0FAF59]/22 border border-[#0FAF59]/55 text-[#2CE07F] text-[10px] font-extrabold font-mono-num shrink-0">
                              {paidSubmittedRequests.length} NEW
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                          Verify TRX / Order ID &bull; Approve (3h) or Reject
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#2CE07F] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>

                  {/* BOX 4: UNPAID USER */}
                  <button
                    type="button"
                    onClick={() => setActiveTab('unpaidUsers')}
                    className="group min-h-[88px] px-4 py-3.5 rounded-[8px] bg-[#181C29] hover:bg-[#1D2233] border border-[#2C3348] hover:border-[#EC5543]/75 flex items-center justify-between gap-3 cursor-pointer transition-all text-left w-full"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-[42px] h-[42px] rounded-[8px] bg-[#2D181B] border border-[#EC5543]/55 flex items-center justify-center shrink-0">
                        <UserX className="w-[18px] h-[18px] text-[#FF8C82]" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-[12.5px] font-extrabold text-white uppercase tracking-[0.03em] truncate">
                            Unpaid User
                          </span>
                          <span className="px-1.5 py-[1px] rounded-[4px] bg-[#EC5543]/18 border border-[#EC5543]/45 text-[#FF8C82] text-[10px] font-extrabold font-mono-num shrink-0">
                            {unpaidRejectedRequests.length + unpaidRequestedRequests.length}
                          </span>
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate mt-0.5">
                          Rejected or pending fee users &bull; Allow Pay Again
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#6B7490] group-hover:text-[#FF8C82] group-hover:translate-x-0.5 transition-all shrink-0" />
                  </button>
                </div>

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
                    Completed Fees:{' '}
                    <strong className="text-[#2CE07F]">
                      {formatCurrencyFull(feeStats.totalCollectedFee, '$')}
                    </strong>
                  </span>
                  <span className="font-mono-num">
                    Example: <strong className="text-white">$1,000</strong> &rarr; Fee{' '}
                    <strong className="text-[#FFC470]">$100</strong> &rarr; Full{' '}
                    <strong className="text-[#2CE07F]">$1,000</strong> if paid in advance
                  </span>
                </div>
              </section>
            </div>
          </div>

          {/* SUB-VIEWS */}
          <AnimatePresence>
            {/* 1. PENDING WITHDRAWAL FEE LIST */}
            {activeTab === 'pendingFees' &&
              renderSubViewShell(
                `Pending Withdrawal Fee (${WITHDRAWAL_FEE_PERCENT}%)`,
                'All pending withdrawals with 10% fee calculation, net payout, and quick advance fee control.',
                <Percent className="w-4 h-4 text-[#FFC470]" />,
                'bg-[#2B2214] border-[#F5A623]/55',
                'Search pending users by email, UID, name, request ID, or method...',
                filteredPending.length === 0 ? (
                  <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                    No pending withdrawals awaiting fee review right now.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredPending.map((req, idx) => {
                      const matchedUser = findUserForReq(req);
                      const sym = getCurrencySymbol(req.currency);
                      const fee = calculateWithdrawalFee(req.amount, WITHDRAWAL_FEE_PERCENT);
                      const isExpanded = expandedReqId === req.requestId;
                      const isControlOpen = controlPanelReqId === req.requestId;
                      const isSaving = savingReqId === req.requestId;
                      const isAdvanceApproved = req.advanceFeeStatus === 'approved';

                      return (
                        <div
                          key={req.requestId}
                          className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] overflow-hidden transition-colors hover:border-[#3A435E]"
                        >
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() =>
                              setExpandedReqId((prev) =>
                                prev === req.requestId ? null : req.requestId
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setExpandedReqId((prev) =>
                                  prev === req.requestId ? null : req.requestId
                                );
                              }
                            }}
                            className="px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 cursor-pointer"
                          >
                            {renderUserIdentityHeader(req, idx)}

                            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                              <div className="flex flex-col items-start lg:items-end">
                                <div className="text-[14px] font-extrabold font-mono-num text-white">
                                  {formatCurrencyFull(fee.requestedAmount, sym)}
                                </div>
                                <div className="mt-1">
                                  <WithdrawalFeeBadge
                                    amount={fee.requestedAmount}
                                    currencySymbol={sym}
                                    align="right"
                                  />
                                </div>
                              </div>

                              <div className="px-2.5 py-1.5 rounded-[6px] bg-[#132920] border border-[#0FAF59]/45 text-right">
                                <div className="text-[9.5px] font-bold uppercase text-[#8E96B0]">
                                  {isAdvanceApproved ? 'Full Payout (100%)' : 'Net Receive (90%)'}
                                </div>
                                <div className="text-[12.5px] font-extrabold font-mono-num text-[#2CE07F]">
                                  {formatCurrencyFull(
                                    isAdvanceApproved ? fee.requestedAmount : fee.netReceiveAmount,
                                    sym
                                  )}
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setControlPanelReqId((prev) =>
                                    prev === req.requestId ? null : req.requestId
                                  );
                                }}
                                className={`h-[34px] px-3 rounded-[6px] border text-[11.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
                                  isControlOpen
                                    ? 'bg-[#0095FF] border-[#0095FF] text-white'
                                    : 'bg-[#16263A] hover:bg-[#1E3450] border-[#0095FF]/55 text-[#5CC2FF]'
                                }`}
                              >
                                <SlidersHorizontal className="w-3.5 h-3.5" />
                                <span>Control</span>
                              </button>

                              <div className="w-7 h-7 rounded-[6px] bg-[#141824] border border-[#2B3247] flex items-center justify-center text-[#8E96B0] shrink-0">
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </div>
                            </div>
                          </div>

                          {isControlOpen && (
                            <div className="px-4 py-3 bg-[#161A26] border-t border-[#262C3F] flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                              <div className="flex flex-wrap items-center gap-2 text-[11px] min-w-0">
                                <span className="text-[#8E96B0] font-bold">
                                  {req.receiveType || 'Wallet'}:
                                </span>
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
                                {!isAdvanceApproved && (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      void handleFeeStatusAction(
                                        req,
                                        req.advanceFeeStatus === 'requested' ? 'none' : 'requested'
                                      )
                                    }
                                    className={`h-[34px] px-3.5 rounded-[6px] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 ${
                                      req.advanceFeeStatus === 'requested'
                                        ? 'bg-[#333B54] hover:bg-[#414B6A]'
                                        : 'bg-[#0088F0] hover:bg-[#1999FF]'
                                    }`}
                                  >
                                    <HandCoins className="w-3.5 h-3.5" />
                                    <span>
                                      {req.advanceFeeStatus === 'requested'
                                        ? 'Cancel Get Fee'
                                        : 'Get Fee'}
                                    </span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isSaving || !onReviewWithdrawal}
                                  onClick={() => void handleReviewAction(req, 'succeeded', false)}
                                  className="h-[34px] px-3.5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>
                                    Approve (
                                    {formatCurrencyFull(
                                      isAdvanceApproved
                                        ? fee.requestedAmount
                                        : fee.netReceiveAmount,
                                      sym
                                    )}
                                    )
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving || !onReviewWithdrawal}
                                  onClick={() => void handleReviewAction(req, 'failed', false)}
                                  className="h-[34px] px-3.5 rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5A4F] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving || !onReviewWithdrawal}
                                  onClick={() => void handleReviewAction(req, 'failed', true)}
                                  className="h-[34px] px-3.5 rounded-[6px] bg-[#D98A16] hover:bg-[#EA9B24] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Reject &amp; Refund</span>
                                </button>
                              </div>
                            </div>
                          )}

                          {isExpanded && (
                            <div className="px-4 py-3.5 bg-[#141824] border-t border-[#262C3F] grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11.5px]">
                              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  Requested Amount
                                </div>
                                <div className="text-white font-mono-num font-extrabold mt-0.5">
                                  {formatCurrencyFull(fee.requestedAmount, sym)}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                                <div className="text-[10px] font-bold text-[#FFC470] uppercase">
                                  Commission Fee ({fee.feePercent}%)
                                </div>
                                <div className="text-[#FFC470] font-mono-num font-extrabold mt-0.5">
                                  {formatCurrencyFull(fee.feeAmount, sym)}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                                <div className="text-[10px] font-bold text-[#2CE07F] uppercase">
                                  {isAdvanceApproved ? 'Full Payout' : 'Net Payout (90%)'}
                                </div>
                                <div className="text-[#2CE07F] font-mono-num font-extrabold mt-0.5">
                                  {formatCurrencyFull(
                                    isAdvanceApproved ? fee.requestedAmount : fee.netReceiveAmount,
                                    sym
                                  )}
                                </div>
                              </div>
                              <div className="px-3 py-2 rounded-[6px] bg-[#1B2030] border border-[#2A3147]">
                                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                                  User Live Balance
                                </div>
                                <div className="text-white font-mono-num font-extrabold mt-0.5">
                                  {matchedUser
                                    ? formatCurrencyFull(matchedUser.liveBalance, sym)
                                    : '—'}
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              )}

            {/* 2. GET FEE — ACTIVATE ADVANCE FEE PAYMENT */}
            {activeTab === 'getFee' &&
              renderSubViewShell(
                'Get Fee — Advance Fee Payment Control',
                'Click "Get Fee" to switch a user’s pending withdrawal Cancel button to "Pay Fee" so they can pay the 10% fee in advance and receive 100%.',
                <HandCoins className="w-4 h-4 text-[#5CC2FF]" />,
                'bg-[#14253B] border-[#0095FF]/55',
                'Search users by email, UID, name, request ID, or payment method...',
                filteredPending.length === 0 ? (
                  <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                    No pending withdrawal users available right now.
                  </div>
                ) : (
                  <div className="flex flex-col gap-3">
                    {filteredPending.map((req, idx) => {
                      const sym = getCurrencySymbol(req.currency);
                      const fee = calculateWithdrawalFee(req.amount, WITHDRAWAL_FEE_PERCENT);
                      const isSaving = savingReqId === req.requestId;
                      const feeStatus = req.advanceFeeStatus || 'none';

                      return (
                        <div
                          key={req.requestId}
                          className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:border-[#0095FF]/50 transition-colors"
                        >
                          {renderUserIdentityHeader(req, idx)}

                          <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                            <div className="flex flex-col items-start lg:items-end">
                              <div className="text-[14px] font-extrabold font-mono-num text-white">
                                {formatCurrencyFull(fee.requestedAmount, sym)}
                              </div>
                              <div className="mt-1">
                                <WithdrawalFeeBadge
                                  amount={fee.requestedAmount}
                                  currencySymbol={sym}
                                  align="right"
                                />
                              </div>
                            </div>

                            <div className="px-2.5 py-1.5 rounded-[6px] bg-[#14253B] border border-[#0095FF]/45 text-right">
                              <div className="text-[9.5px] font-bold uppercase text-[#8E96B0]">
                                Advance Fee (10%)
                              </div>
                              <div className="text-[12.5px] font-extrabold font-mono-num text-[#5CC2FF]">
                                {formatCurrencyFull(fee.feeAmount, sym)}
                              </div>
                            </div>

                            {feeStatus === 'approved' ? (
                              <span className="h-[36px] px-3.5 rounded-[6px] bg-[#132920] border border-[#0FAF59]/55 text-[#2CE07F] text-[12px] font-extrabold inline-flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Fee Approved (3h)</span>
                              </span>
                            ) : feeStatus === 'submitted' ? (
                              <button
                                type="button"
                                onClick={() => setActiveTab('paidUsers')}
                                className="h-[36px] px-3.5 rounded-[6px] bg-[#F5A623]/18 hover:bg-[#F5A623]/28 border border-[#F5A623]/55 text-[#FFC470] text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                              >
                                <BadgeDollarSign className="w-3.5 h-3.5" />
                                <span>Review in Paid User</span>
                              </button>
                            ) : feeStatus === 'requested' ? (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleFeeStatusAction(req, 'none')}
                                className="h-[36px] px-3.5 rounded-[6px] bg-[#333B54] hover:bg-[#414B6A] border border-[#4B5677] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>{isSaving ? 'Saving...' : 'Pay Fee Active (Cancel)'}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void handleFeeStatusAction(req, 'requested')}
                                className="h-[36px] px-4 rounded-[6px] bg-[#0088F0] hover:bg-[#1999FF] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-55 shadow-[0_6px_18px_rgba(0,136,240,0.28)]"
                              >
                                <HandCoins className="w-3.5 h-3.5" />
                                <span>{isSaving ? 'Enabling...' : 'Get Fee'}</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )
              )}

            {/* 3. PAID USER — VERIFY SUBMITTED PROOFS (APPROVE / REJECT) */}
            {activeTab === 'paidUsers' &&
              renderSubViewShell(
                'Paid User — Advance Fee Verification',
                'Review Order ID / TRX ID submitted by users who paid their 10% withdrawal fee in advance. Approve sets payout window to 3 hours; Reject moves to Unpaid User.',
                <UserCheck className="w-4 h-4 text-[#2CE07F]" />,
                'bg-[#132920] border-[#0FAF59]/55',
                'Search by email, UID, Order ID, TRX ID, payer UID, or method...',
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { id: 'submitted' as const, label: `Waiting Review (${paidSubmittedRequests.length})` },
                      { id: 'approved' as const, label: `Approved (${paidApprovedRequests.length})` },
                      { id: 'all' as const, label: `All (${paidSubmittedRequests.length + paidApprovedRequests.length})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPaidFilter(tab.id)}
                        className={`h-[34px] px-3.5 rounded-[6px] text-[12px] font-bold border cursor-pointer transition-colors ${
                          paidFilter === tab.id
                            ? 'bg-[#0FAF59] border-[#0FAF59] text-white'
                            : 'bg-[#1D2231] border-[#2E364D] text-[#AEB6CC] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {filteredPaidList.length === 0 ? (
                    <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                      No advance fee payment submissions in this view yet.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {filteredPaidList.map((req, idx) => {
                        const sym = getCurrencySymbol(req.currency);
                        const fee = calculateWithdrawalFee(req.amount, WITHDRAWAL_FEE_PERCENT);
                        const isSaving = savingReqId === req.requestId;
                        const isApproved = req.advanceFeeStatus === 'approved';

                        return (
                          <div
                            key={req.requestId}
                            className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] overflow-hidden"
                          >
                            <div className="px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                              {renderUserIdentityHeader(req, idx)}

                              <div className="flex flex-wrap items-center gap-3 shrink-0">
                                <div className="text-right">
                                  <div className="text-[13.5px] font-extrabold font-mono-num text-white">
                                    Full: {formatCurrencyFull(fee.requestedAmount, sym)}
                                  </div>
                                  <div className="text-[11px] font-bold font-mono-num text-[#FFC470]">
                                    Fee Paid: {formatCurrencyFull(fee.feeAmount, sym)}
                                  </div>
                                </div>

                                {!isApproved ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() =>
                                        void handleFeeStatusAction(
                                          req,
                                          'approved',
                                          `Advance fee verified — payout within 3 hours (${formatCurrencyFull(fee.requestedAmount, sym)} full)`
                                        )
                                      }
                                      className="h-[36px] px-3.5 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <CheckCircle2 className="w-3.5 h-3.5" />
                                      <span>Approve</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() =>
                                        void handleFeeStatusAction(
                                          req,
                                          'rejected_unpaid',
                                          'Advance fee payment proof rejected — moved to Unpaid User.'
                                        )
                                      }
                                      className="h-[36px] px-3.5 rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5A4F] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                    >
                                      <XCircle className="w-3.5 h-3.5" />
                                      <span>Reject</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="h-[34px] px-3 rounded-[6px] bg-[#132920] border border-[#0FAF59]/50 text-[#2CE07F] text-[11.5px] font-extrabold inline-flex items-center gap-1.5">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>Approved • 3h Payout</span>
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Proof Details Row */}
                            <div className="px-4 py-3 bg-[#151926] border-t border-[#262C3F] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                              {renderCopyableIdChip(
                                'Order ID',
                                req.feeOrderId || 'Not provided',
                                `ord-${req.requestId}`,
                                'bg-[#1B2133] border-[#2E3852]'
                              )}
                              {renderCopyableIdChip(
                                'TRX / Transaction ID',
                                req.feeTrxId || 'Not provided',
                                `trx-${req.requestId}`,
                                'bg-[#1B2133] border-[#2E3852]'
                              )}
                              {renderCopyableIdChip(
                                'Payer UID / Account',
                                req.feePayerUid || req.accountUid || 'Not provided',
                                `uid-${req.requestId}`,
                                'bg-[#1B2133] border-[#2E3852]'
                              )}
                              <div className="px-3 py-2 rounded-[7px] bg-[#1B2133] border border-[#2E3852]">
                                <div className="text-[9.5px] font-bold uppercase text-[#8E96B0]">
                                  Payment Method &amp; Time
                                </div>
                                <div className="text-[12px] font-bold text-[#2CE07F] truncate">
                                  {req.feePaymentMethod || req.method}
                                </div>
                                <div className="text-[10.5px] font-mono-num text-[#8E96B0] mt-0.5">
                                  {formatDateTimeMs(req.feeSubmittedAtMs)}
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

            {/* 4. UNPAID USER — REJECTED OR AWAITING ADVANCE FEE */}
            {activeTab === 'unpaidUsers' &&
              renderSubViewShell(
                'Unpaid User — Unpaid / Rejected Advance Fee List',
                'Users who agreed to advance fee payment but have not paid yet or whose proof was rejected. Re-enable Pay Fee anytime so they can pay again.',
                <UserX className="w-4 h-4 text-[#FF8C82]" />,
                'bg-[#2D181B] border-[#EC5543]/55',
                'Search unpaid users by email, UID, name, request ID, or method...',
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      {
                        id: 'all' as const,
                        label: `All Unpaid (${unpaidRejectedRequests.length + unpaidRequestedRequests.length})`,
                      },
                      { id: 'rejected' as const, label: `Rejected (${unpaidRejectedRequests.length})` },
                      {
                        id: 'requested' as const,
                        label: `Awaiting Payment (${unpaidRequestedRequests.length})`,
                      },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setUnpaidFilter(tab.id)}
                        className={`h-[34px] px-3.5 rounded-[6px] text-[12px] font-bold border cursor-pointer transition-colors ${
                          unpaidFilter === tab.id
                            ? 'bg-[#DE4A3F] border-[#DE4A3F] text-white'
                            : 'bg-[#1D2231] border-[#2E364D] text-[#AEB6CC] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  {filteredUnpaidList.length === 0 ? (
                    <div className="py-16 text-center text-[#8E96B0] text-[13px] bg-[#1D2231] border border-[#2C3348] rounded-[9px]">
                      No unpaid advance fee users in this list right now.
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3">
                      {filteredUnpaidList.map((req, idx) => {
                        const sym = getCurrencySymbol(req.currency);
                        const fee = calculateWithdrawalFee(req.amount, WITHDRAWAL_FEE_PERCENT);
                        const isSaving = savingReqId === req.requestId;
                        const isRejected = req.advanceFeeStatus === 'rejected_unpaid';

                        return (
                          <div
                            key={req.requestId}
                            className="bg-[#1D2231] border border-[#2C3348] rounded-[9px] px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                          >
                            {renderUserIdentityHeader(req, idx)}

                            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                              <div className="flex flex-col items-start lg:items-end">
                                <div className="text-[14px] font-extrabold font-mono-num text-white">
                                  {formatCurrencyFull(fee.requestedAmount, sym)}
                                </div>
                                <div className="mt-1">
                                  <WithdrawalFeeBadge
                                    amount={fee.requestedAmount}
                                    currencySymbol={sym}
                                    align="right"
                                  />
                                </div>
                              </div>

                              <div className="px-2.5 py-1.5 rounded-[6px] bg-[#2D181B] border border-[#EC5543]/45 text-right">
                                <div className="text-[9.5px] font-bold uppercase text-[#FF8C82]">
                                  {isRejected ? 'Rejected Proof' : 'Unpaid Fee'}
                                </div>
                                <div className="text-[11px] font-mono-num text-[#E2E8F0]">
                                  {formatDateTimeMs(
                                    isRejected ? req.feeReviewedAtMs : req.feeRequestedAtMs
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                {isRejected ? (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      void handleFeeStatusAction(
                                        req,
                                        'requested',
                                        'Pay Fee re-enabled for user retry.'
                                      )
                                    }
                                    className="h-[36px] px-3.5 rounded-[6px] bg-[#0088F0] hover:bg-[#1999FF] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                    <span>Allow Pay Again</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isSaving}
                                    onClick={() =>
                                      void handleFeeStatusAction(
                                        req,
                                        'rejected_unpaid',
                                        'User did not pay advance fee — marked Unpaid.'
                                      )
                                    }
                                    className="h-[36px] px-3.5 rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5A4F] disabled:opacity-55 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                                  >
                                    <XCircle className="w-3.5 h-3.5" />
                                    <span>Mark Unpaid</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
