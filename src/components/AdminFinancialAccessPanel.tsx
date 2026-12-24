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
  Copy,
  Edit3,
  History,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  CRYPTO_DEPOSIT_METHODS,
  DepositCategoryId,
  DepositPaymentMethod,
  EPAY_DEPOSIT_METHODS,
  POPULAR_DEPOSIT_METHODS,
} from '../data/depositMethods';
import { CurrencyCode } from '../types/trading';
import { getCurrencyConfig } from '../data/currencies';
import {
  FinancialTransactionRecord,
  FinancialTransactionStatus,
  FinancialTransactionType,
  formatDateParts,
  formatPaymentsDateTime,
} from '../utils/financialHistory';

export interface AdminCreateOwnTransactionInput {
  type: FinancialTransactionType;
  method: string;
  amount: number;
  status: FinancialTransactionStatus;
  dateStr: string;
  timeStr: string;
  receiveType?: string;
  accountDetails?: string;
  deductLiveBalance?: boolean;
}

export interface AdminEditOwnTransactionInput {
  originalId: string;
  originalType?: FinancialTransactionType;
  type: FinancialTransactionType;
  id: string;
  method: string;
  amount: number;
  status: FinancialTransactionStatus;
  dateStr: string;
  timeStr: string;
  receiveType?: string;
  accountDetails?: string;
}

export interface AdminFinancialAccessOverlayProps {
  open: boolean;
  isBn: boolean;
  ownAccountId: string;
  ownAccountEmail: string;
  ownCurrency: CurrencyCode;
  ownLiveBalance: number;
  ownTransactions: FinancialTransactionRecord[];
  onClose: () => void;
  onCreateTransaction: (input: AdminCreateOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
  onReviewTransaction: (
    tx: FinancialTransactionRecord,
    nextStatus: FinancialTransactionStatus,
    options?: { refundLiveBalance?: boolean }
  ) => { ok: boolean; message: string };
  onEditTransaction: (input: AdminEditOwnTransactionInput) => {
    ok: boolean;
    message: string;
  };
}

type AdminAccessSubView = 'main' | 'history';
type HistoryFilterTab = 'all' | 'pending' | 'deposit' | 'withdrawal' | 'succeeded' | 'failed';

// Deduplicated master list of all available payment methods
function buildUniqueMethods(): DepositPaymentMethod[] {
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

const ALL_UNIQUE_METHODS: DepositPaymentMethod[] = buildUniqueMethods();

const DEFAULT_RECEIVE_TYPES = [
  'Binance account ID',
  'Binance account email',
  'Wallet Address',
  'Personal Number',
  'Bybit UID',
  'Account Email',
];

function formatMoney(amount: number, currency: CurrencyCode): string {
  const sym = getCurrencyConfig(currency)?.symbol || '$';
  return `${sym}${amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const AdminFinancialAccessOverlay: React.FC<AdminFinancialAccessOverlayProps> = ({
  open,
  isBn,
  ownAccountId,
  ownAccountEmail,
  ownCurrency,
  ownLiveBalance,
  ownTransactions,
  onClose,
  onCreateTransaction,
  onReviewTransaction,
  onEditTransaction,
}) => {
  const [subView, setSubView] = useState<AdminAccessSubView>('main');
  const [createTab, setCreateTab] = useState<FinancialTransactionType | null>(null);
  const [createCategory, setCreateCategory] = useState<DepositCategoryId>('popular');
  const [createMethodSearch, setCreateMethodSearch] = useState('');
  const [selectedMethodName, setSelectedMethodName] = useState<string>('Binance Pay');
  const [customMethodInput, setCustomMethodInput] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('100');
  const [dateInput, setDateInput] = useState<string>('');
  const [timeInput, setTimeInput] = useState<string>('');
  const [receiveTypeInput, setReceiveTypeInput] = useState<string>('Binance account ID');
  const [accountDetailsInput, setAccountDetailsInput] = useState<string>('');

  const [historyFilter, setHistoryFilter] = useState<HistoryFilterTab>('all');
  const [historySearch, setHistorySearch] = useState('');
  const [expandedTxKeys, setExpandedTxKeys] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  // Edit modal state
  const [editingTx, setEditingTx] = useState<FinancialTransactionRecord | null>(null);
  const [editId, setEditId] = useState('');
  const [editMethod, setEditMethod] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [editStatus, setEditStatus] = useState<FinancialTransactionStatus>('pending');
  const [editReceiveType, setEditReceiveType] = useState('');
  const [editAccountDetails, setEditAccountDetails] = useState('');

  useEffect(() => {
    if (!open) return;
    setSubView('main');
    setCreateTab(null);
    setEditingTx(null);
    setExpandedTxKeys({});
    setHistoryFilter('all');
    setHistorySearch('');
    setFeedback(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (editingTx) {
        setEditingTx(null);
      } else if (createTab) {
        setCreateTab(null);
      } else if (subView === 'history') {
        setSubView('main');
      } else {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, editingTx, createTab, subView, onClose]);

  const counts = useMemo(() => {
    let pending = 0;
    let succeeded = 0;
    let failed = 0;
    let deposits = 0;
    let withdrawals = 0;
    for (const tx of ownTransactions) {
      if (tx.status === 'pending') pending += 1;
      else if (tx.status === 'succeeded') succeeded += 1;
      else if (tx.status === 'failed') failed += 1;
      if (tx.type === 'deposit') deposits += 1;
      else withdrawals += 1;
    }
    return {
      total: ownTransactions.length,
      pending,
      succeeded,
      failed,
      deposits,
      withdrawals,
    };
  }, [ownTransactions]);

  const filteredMethods = useMemo(() => {
    const q = createMethodSearch.trim().toLowerCase();
    const base =
      q.length > 0
        ? ALL_UNIQUE_METHODS
        : createCategory === 'epay'
        ? EPAY_DEPOSIT_METHODS
        : createCategory === 'crypto'
        ? CRYPTO_DEPOSIT_METHODS
        : POPULAR_DEPOSIT_METHODS.filter(
            (m, i, arr) =>
              arr.findIndex((x) => x.name.toLowerCase() === m.name.toLowerCase()) === i
          );
    if (!q) return base;
    return base.filter((m) => m.name.toLowerCase().includes(q));
  }, [createCategory, createMethodSearch]);

  const filteredHistory = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return ownTransactions.filter((tx) => {
      if (historyFilter === 'pending' && tx.status !== 'pending') return false;
      if (historyFilter === 'deposit' && tx.type !== 'deposit') return false;
      if (historyFilter === 'withdrawal' && tx.type !== 'withdrawal') return false;
      if (historyFilter === 'succeeded' && tx.status !== 'succeeded') return false;
      if (historyFilter === 'failed' && tx.status !== 'failed') return false;
      if (!q) return true;
      return (
        tx.id.toLowerCase().includes(q) ||
        tx.method.toLowerCase().includes(q) ||
        (tx.receiveType || '').toLowerCase().includes(q) ||
        (tx.accountDetails || '').toLowerCase().includes(q)
      );
    });
  }, [ownTransactions, historyFilter, historySearch]);

  const pendingOrRecent = useMemo(() => {
    const pendingList = ownTransactions.filter((t) => t.status === 'pending');
    const rest = ownTransactions.filter((t) => t.status !== 'pending');
    return [...pendingList, ...rest].slice(0, 8);
  }, [ownTransactions]);

  const showNotice = (ok: boolean, msg: string) => {
    setFeedback({ ok, msg });
  };

  const openCreateModal = (type: FinancialTransactionType) => {
    const nowParts = formatDateParts(new Date());
    setCreateTab(type);
    setCreateCategory('popular');
    setCreateMethodSearch('');
    setSelectedMethodName('Binance Pay');
    setCustomMethodInput('');
    setAmountInput('100');
    setDateInput(nowParts.dateStr);
    setTimeInput(nowParts.timeStr);
    setReceiveTypeInput('Binance account ID');
    setAccountDetailsInput('');
    setFeedback(null);
  };

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!createTab) return;
    const amt = parseFloat(amountInput.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      showNotice(false, isBn ? 'সঠিক অ্যামাউন্ট লিখুন।' : 'Please enter a valid amount > 0.');
      return;
    }
    const methodName = (customMethodInput.trim() || selectedMethodName || 'Binance Pay').slice(
      0,
      48
    );
    const nowParts = formatDateParts(new Date());
    const res = onCreateTransaction({
      type: createTab,
      method: methodName,
      amount: Number(amt.toFixed(2)),
      status: 'pending',
      dateStr: dateInput.trim() || nowParts.dateStr,
      timeStr: timeInput.trim() || nowParts.timeStr,
      receiveType: createTab === 'withdrawal' ? receiveTypeInput.trim() || undefined : undefined,
      accountDetails:
        createTab === 'withdrawal' ? accountDetailsInput.trim() || undefined : undefined,
    });
    showNotice(res.ok, res.message);
    if (res.ok) {
      setCreateTab(null);
    }
  };

  const handleReview = (
    tx: FinancialTransactionRecord,
    nextStatus: FinancialTransactionStatus,
    refundLiveBalance = false
  ) => {
    const res = onReviewTransaction(tx, nextStatus, { refundLiveBalance });
    showNotice(res.ok, res.message);
  };

  const openEditModal = (tx: FinancialTransactionRecord) => {
    setEditingTx(tx);
    setEditId(tx.id);
    setEditMethod(tx.method);
    setEditAmount(String(tx.amount));
    setEditDate(tx.dateStr);
    setEditTime(tx.timeStr);
    setEditStatus(tx.status);
    setEditReceiveType(tx.receiveType || '');
    setEditAccountDetails(tx.accountDetails || '');
    setFeedback(null);
  };

  const handleSubmitEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const cleanId = editId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (!cleanId) {
      showNotice(false, isBn ? 'সঠিক ট্রানজেকশন ID দিন।' : 'Please enter a valid transaction ID.');
      return;
    }
    const amt = parseFloat(editAmount.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amt) || amt <= 0) {
      showNotice(false, isBn ? 'সঠিক অ্যামাউন্ট দিন।' : 'Please enter a valid amount > 0.');
      return;
    }
    const res = onEditTransaction({
      originalId: editingTx.id,
      type: editingTx.type,
      id: cleanId.slice(0, 32),
      method: (editMethod.trim() || editingTx.method).slice(0, 48),
      amount: Number(amt.toFixed(2)),
      status: editStatus,
      dateStr: editDate.trim() || editingTx.dateStr,
      timeStr: editTime.trim() || editingTx.timeStr,
      receiveType: editingTx.type === 'withdrawal' ? editReceiveType.trim() || undefined : undefined,
      accountDetails:
        editingTx.type === 'withdrawal' ? editAccountDetails.trim() || undefined : undefined,
    });
    showNotice(res.ok, res.message);
    if (res.ok) {
      setEditingTx(null);
    }
  };

  const handleCopy = (key: string, value: string) => {
    try {
      void navigator.clipboard.writeText(value);
    } catch {
      // Ignore clipboard failures
    }
    setCopiedId(key);
    window.setTimeout(() => setCopiedId((cur) => (cur === key ? null : cur)), 1500);
  };

  const sym = getCurrencyConfig(ownCurrency)?.symbol || '$';

  const renderTransactionRow = (tx: FinancialTransactionRecord, idx: number) => {
    const rowKey = `${tx.type}:${tx.id}`;
    const isExpanded = Boolean(expandedTxKeys[rowKey]);
    const isDeposit = tx.type === 'deposit';

    return (
      <div
        key={rowKey}
        className={`bg-[#1E2333] border rounded-[8px] overflow-hidden transition-colors ${
          tx.status === 'pending'
            ? 'border-[#F5A623]/55'
            : tx.status === 'failed'
            ? 'border-[#EC5543]/40'
            : 'border-[#2E354B]'
        }`}
      >
        {/* Short Summary Row */}
        <div
          role="button"
          tabIndex={0}
          onClick={() =>
            setExpandedTxKeys((prev) => ({
              ...prev,
              [rowKey]: !prev[rowKey],
            }))
          }
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setExpandedTxKeys((prev) => ({
                ...prev,
                [rowKey]: !prev[rowKey],
              }));
            }
          }}
          className="px-3.5 sm:px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 cursor-pointer hover:bg-[#23293B] transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <div className="w-[34px] h-[34px] rounded-[6px] bg-[#141824] border border-[#2C3348] flex items-center justify-center font-mono-num text-[11.5px] font-bold text-[#9BA3BC] shrink-0">
              #{String(idx + 1).padStart(2, '0')}
            </div>

            <div
              className={`w-[34px] h-[34px] rounded-[7px] flex items-center justify-center shrink-0 border ${
                isDeposit
                  ? 'bg-[#13293A] border-[#2C5C84] text-[#4BB5FF]'
                  : 'bg-[#132920] border-[#0FAF59]/50 text-[#2CE07F]'
              }`}
            >
              {isDeposit ? (
                <ArrowDownToLine className="w-4 h-4" />
              ) : (
                <ArrowUpFromLine className="w-4 h-4" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[13px] font-normal text-white font-mono-num">
                  #{tx.id}
                </span>
                <span
                  className={`px-1.5 py-[1px] rounded-[3px] text-[10px] font-bold uppercase ${
                    isDeposit
                      ? 'bg-[#0095FF]/18 text-[#63C0FF] border border-[#0095FF]/35'
                      : 'bg-[#8F4DFF]/18 text-[#D6B4FF] border border-[#A36BFF]/35'
                  }`}
                >
                  {isDeposit ? 'Deposit' : 'Payout'}
                </span>
                <span
                  className={`px-1.5 py-[1px] rounded-[3px] text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                    tx.status === 'succeeded'
                      ? 'bg-[#0FAF59]/18 text-[#2CE07F] border border-[#0FAF59]/45'
                      : tx.status === 'failed'
                      ? 'bg-[#EC5543]/18 text-[#FF8C82] border border-[#EC5543]/45'
                      : 'bg-[#F5A623]/18 text-[#FFC470] border border-[#F5A623]/45'
                  }`}
                >
                  {tx.status === 'succeeded' ? (
                    <CheckCircle2 className="w-2.5 h-2.5" />
                  ) : tx.status === 'failed' ? (
                    <XCircle className="w-2.5 h-2.5" />
                  ) : (
                    <Clock className="w-2.5 h-2.5" />
                  )}
                  <span>{tx.status}</span>
                </span>
                {tx.isLocalAdminEdit && (
                  <span className="px-1.5 py-[1px] rounded-[3px] bg-[#2B3246] text-[#B8C1D9] text-[9.5px] font-bold">
                    EDITED
                  </span>
                )}
              </div>
              <div className="text-[12px] text-[#9BA3BC] mt-0.5 truncate">
                {tx.method} • {formatPaymentsDateTime(tx)}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div
              className={`text-[14.5px] font-medium tabular-nums ${
                isDeposit ? 'text-[#0FAF59]' : 'text-[#FF6251]'
              }`}
            >
              {isDeposit ? '+' : '-'}
              {sym}
              {tx.amount.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <div className="w-[28px] h-[28px] rounded-[5px] bg-[#161A28] border border-[#2C3348] flex items-center justify-center text-[#9BA3BC]">
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </div>
          </div>
        </div>

        {/* Expanded Full Details + Verification + Edit Buttons */}
        {isExpanded && (
          <div className="border-t border-[#2A3147] bg-[#171B28] px-4 py-3.5 flex flex-col gap-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
              <div className="bg-[#1D2232] border border-[#2C3348] rounded-[6px] px-3 py-2">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  Transaction ID
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span className="font-mono-num text-white truncate">{tx.id}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(rowKey, tx.id)}
                    className="text-[#4BB5FF] hover:text-white cursor-pointer shrink-0"
                    title="Copy ID"
                  >
                    {copiedId === rowKey ? (
                      <Check className="w-3.5 h-3.5 text-[#2CE07F]" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="bg-[#1D2232] border border-[#2C3348] rounded-[6px] px-3 py-2">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  Date &amp; Time
                </div>
                <div className="text-[#E6EBF5] tabular-nums mt-0.5">
                  {tx.dateStr} {tx.timeStr}
                </div>
              </div>

              <div className="bg-[#1D2232] border border-[#2C3348] rounded-[6px] px-3 py-2">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">
                  Payment Method
                </div>
                <div className="text-[#E6EBF5] mt-0.5 truncate">{tx.method}</div>
              </div>

              <div className="bg-[#1D2232] border border-[#2C3348] rounded-[6px] px-3 py-2">
                <div className="text-[10px] font-bold text-[#7D859F] uppercase">Amount</div>
                <div className="text-[#0FAF59] font-medium tabular-nums mt-0.5">
                  {formatMoney(tx.amount, ownCurrency)}
                </div>
              </div>
            </div>

            {!isDeposit && (tx.receiveType || tx.accountDetails) && (
              <div className="bg-[#1D2232] border border-[#2C3348] rounded-[6px] px-3 py-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-[12px]">
                {tx.receiveType && (
                  <div>
                    <span className="text-[#7D859F]">Receive type: </span>
                    <span className="text-[#E6EBF5]">{tx.receiveType}</span>
                  </div>
                )}
                {tx.accountDetails && (
                  <div>
                    <span className="text-[#7D859F]">Details: </span>
                    <span className="text-[#E6EBF5] font-mono-num">{tx.accountDetails}</span>
                  </div>
                )}
              </div>
            )}

            {/* 3 Control Buttons + 4th Edit Button */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleReview(tx, 'succeeded', false)}
                disabled={tx.status === 'succeeded'}
                className="h-[34px] px-3.5 rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{isBn ? 'অ্যাপ্রুভ (Succeeded)' : 'Approve (Succeeded)'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleReview(tx, 'failed', false)}
                disabled={tx.status === 'failed' && !tx.refunded}
                className="h-[34px] px-3.5 rounded-[5px] bg-[#EC5543] hover:bg-[#F56554] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>{isBn ? 'রিজেক্ট (Failed)' : 'Reject (Failed)'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleReview(tx, 'failed', true)}
                disabled={
                  isDeposit ? !tx.balanceApplied : Boolean(tx.refunded && tx.status === 'failed')
                }
                className="h-[34px] px-3.5 rounded-[5px] bg-[#F5A623] hover:bg-[#FFB63D] disabled:opacity-45 disabled:cursor-not-allowed text-[#151824] text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {isDeposit
                    ? isBn
                      ? 'রিজেক্ট ও ব্যালেন্স রিভার্স'
                      : 'Reject & Revert'
                    : isBn
                    ? 'রিজেক্ট ও রিফান্ড'
                    : 'Reject & Refund'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => openEditModal(tx)}
                className="h-[34px] px-3.5 rounded-[5px] bg-[#2D62FF] hover:bg-[#3F70FF] text-white text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>{isBn ? 'এডিট' : 'Edit'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.18, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[120] bg-[#151824] flex flex-col overflow-hidden"
        >
          {/* STICKY TOP BAR */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1320px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    if (subView === 'history') {
                      setSubView('main');
                    } else {
                      onClose();
                    }
                  }}
                  className="w-[36px] h-[36px] rounded-[7px] bg-[#252B3E] hover:bg-[#323A52] border border-[#363F5B] text-[#DCE1EE] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                  title={isBn ? 'ফিরে যান' : 'Back'}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <div className="w-[38px] h-[38px] rounded-[8px] bg-[#26193A] border border-[#8F4DFF]/65 flex items-center justify-center shrink-0">
                  {subView === 'history' ? (
                    <History className="w-5 h-5 text-[#C99EFF]" />
                  ) : (
                    <Wallet className="w-5 h-5 text-[#C99EFF]" />
                  )}
                </div>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      {subView === 'history'
                        ? isBn
                          ? 'অ্যাডমিন ফিনান্সিয়াল হিস্ট্রি'
                          : 'Admin Financial History'
                        : isBn
                        ? 'অ্যাডমিন ফিনান্সিয়াল অ্যাক্সেস'
                        : 'Admin Financial Access'}
                    </h2>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase inline-flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" />
                      <span>{isBn ? 'শুধু সুপার অ্যাডমিন' : 'Super Admin Only'}</span>
                    </span>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 text-[#2CE07F] text-[10px] font-extrabold uppercase">
                      {isBn ? 'নিজস্ব অ্যাকাউন্ট' : 'Own Account Only'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate">
                    {ownAccountEmail} • UID: {ownAccountId} •{' '}
                    {isBn ? 'অন্য কোনো ইউজারের অ্যাকাউন্টে প্রভাব পড়বে না।' : 'Changes apply only to your own account.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close Admin Financial Access"
                className="w-[40px] h-[40px] rounded-[8px] bg-[#252B3E] hover:bg-[#EC5543]/20 border border-[#363F5B] hover:border-[#EC5543]/60 text-[#D6DBE8] hover:text-[#FF7A70] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
              >
                <X className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </header>

          {/* FEEDBACK BANNER */}
          {feedback && (
            <div className="shrink-0 px-4 sm:px-6 pt-3">
              <div
                className={`max-w-[1320px] mx-auto px-4 py-2.5 rounded-[7px] border text-[12.5px] font-bold flex items-center justify-between gap-3 ${
                  feedback.ok
                    ? 'bg-[#0FAF59]/14 border-[#0FAF59]/50 text-[#6FF5AA]'
                    : 'bg-[#EC5543]/14 border-[#EC5543]/50 text-[#FF9B92]'
                }`}
              >
                <span>{feedback.msg}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="opacity-80 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* MAIN CONTENT */}
          {subView === 'main' ? (
            <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-6">
              <div className="max-w-[1060px] mx-auto flex flex-col gap-5">
                {/* Own Account Quick Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-3.5">
                    <div className="text-[10.5px] font-bold text-[#8E96B0] uppercase">
                      {isBn ? 'লাইভ ব্যালেন্স' : 'Own Live Balance'}
                    </div>
                    <div className="text-[19px] font-extrabold font-mono-num text-[#0FAF59] mt-0.5">
                      {formatMoney(ownLiveBalance, ownCurrency)}
                    </div>
                  </div>
                  <div className="bg-[#1E2333] border border-[#F5A623]/35 rounded-[8px] p-3.5">
                    <div className="text-[10.5px] font-bold text-[#FFC470] uppercase">
                      {isBn ? 'পেন্ডিং' : 'Pending'}
                    </div>
                    <div className="text-[19px] font-extrabold font-mono-num text-[#F5A623] mt-0.5">
                      {counts.pending}
                    </div>
                  </div>
                  <div className="bg-[#1E2333] border border-[#0FAF59]/35 rounded-[8px] p-3.5">
                    <div className="text-[10.5px] font-bold text-[#2CE07F] uppercase">
                      {isBn ? 'সাকসেস' : 'Succeeded'}
                    </div>
                    <div className="text-[19px] font-extrabold font-mono-num text-[#2CE07F] mt-0.5">
                      {counts.succeeded}
                    </div>
                  </div>
                  <div className="bg-[#1E2333] border border-[#EC5543]/35 rounded-[8px] p-3.5">
                    <div className="text-[10.5px] font-bold text-[#FF8C82] uppercase">
                      {isBn ? 'ফেইল্ড' : 'Failed'}
                    </div>
                    <div className="text-[19px] font-extrabold font-mono-num text-[#EC5543] mt-0.5">
                      {counts.failed}
                    </div>
                  </div>
                </div>

                {/* TOP TWO MAIN BUTTONS: 1. DEPOSIT  2. ADMIN WITHDRAWAL */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    type="button"
                    onClick={() => openCreateModal('deposit')}
                    className="group bg-[#1E2333] hover:bg-[#232A3E] border border-[#0095FF]/45 hover:border-[#4BB5FF] rounded-[10px] p-5 text-left flex flex-col justify-between gap-4 cursor-pointer transition-all shadow-[0_10px_28px_rgba(0,0,0,0.28)]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-[50px] h-[50px] rounded-[11px] bg-[#16283D] border border-[#2C6BA1] flex items-center justify-center shrink-0">
                        <ArrowDownToLine className="w-6 h-6 text-[#4BB5FF]" />
                      </div>
                      <div>
                        <h3 className="text-[18px] font-extrabold text-white group-hover:text-[#4BB5FF] transition-colors">
                          {isBn ? 'ডিপোজিট (Deposit)' : 'Deposit'}
                        </h3>
                        <p className="text-[12.5px] text-[#9BA3BC] mt-1 leading-relaxed">
                          {isBn
                            ? 'যেকোনো পেমেন্ট মেথড সিলেক্ট করে নিজস্ব অ্যাকাউন্টে ডিপোজিট রিকোয়েস্ট তৈরি করুন এবং নিচে ম্যানুয়ালি অ্যাপ্রুভ/রিজেক্ট করুন।'
                            : 'Select any payment method to create a deposit for your own account, then approve or reject it manually below.'}
                        </p>
                      </div>
                    </div>
                    <div className="h-[40px] px-4 rounded-[6px] bg-[#0082EE] group-hover:bg-[#1394FF] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors">
                      <span>{isBn ? 'ডিপোজিট মেথড খুলুন' : 'Open Deposit Tab'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCreateModal('withdrawal')}
                    className="group bg-[#1E2333] hover:bg-[#232A3E] border border-[#0FAF59]/45 hover:border-[#2CE07F] rounded-[10px] p-5 text-left flex flex-col justify-between gap-4 cursor-pointer transition-all shadow-[0_10px_28px_rgba(0,0,0,0.28)]"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-[50px] h-[50px] rounded-[11px] bg-[#132920] border border-[#0FAF59]/60 flex items-center justify-center shrink-0">
                        <ArrowUpFromLine className="w-6 h-6 text-[#2CE07F]" />
                      </div>
                      <div>
                        <h3 className="text-[18px] font-extrabold text-white group-hover:text-[#2CE07F] transition-colors">
                          {isBn ? 'অ্যাডমিন উইথড্রয়াল' : 'Admin Withdrawal'}
                        </h3>
                        <p className="text-[12.5px] text-[#9BA3BC] mt-1 leading-relaxed">
                          {isBn
                            ? 'যেকোনো পেমেন্ট মেথডে যেকোনো অ্যামাউন্ট দিয়ে নিজস্ব অ্যাকাউন্টের উইথড্রয়াল রিকোয়েস্ট তৈরি করুন এবং নিচে ম্যানুয়ালি রিভিউ করুন।'
                            : 'Create a withdrawal request for your own account using any payment method and any amount, then verify manually.'}
                        </p>
                      </div>
                    </div>
                    <div className="h-[40px] px-4 rounded-[6px] bg-[#0FAF59] group-hover:bg-[#13C264] text-white text-[13px] font-extrabold flex items-center justify-center gap-2 transition-colors">
                      <span>{isBn ? 'উইথড্রয়াল মেথড খুলুন' : 'Open Withdrawal Tab'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </div>
                  </button>
                </div>

                {/* BELOW TWO BUTTONS: ADMIN FINANCIAL HISTORY BUTTON CARD */}
                <button
                  type="button"
                  onClick={() => setSubView('history')}
                  className="group bg-[#212636] hover:bg-[#262C3F] border border-[#8F4DFF]/40 hover:border-[#A970FF] rounded-[9px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-left cursor-pointer transition-all"
                >
                  <div className="flex items-start sm:items-center gap-4">
                    <div className="w-[48px] h-[48px] rounded-[10px] bg-[#26193A] border border-[#8F4DFF]/65 flex items-center justify-center shrink-0">
                      <History className="w-5 h-5 text-[#C99EFF]" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-[16.5px] font-extrabold text-white">
                          {isBn ? 'অ্যাডমিন ফিনান্সিয়াল হিস্ট্রি' : 'Admin Financial History'}
                        </h3>
                        <span className="px-2 py-[2px] rounded-[4px] bg-[#2B3145] text-[#CFD6E8] text-[10.5px] font-bold">
                          {counts.total} {isBn ? 'টি রেকর্ড' : 'RECORDS'}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#9BA3BC] mt-1">
                        {isBn
                          ? 'সব ডিপোজিট ও উইথড্রয়াল হিস্ট্রি দেখুন, অ্যাপ্রুভ/রিজেক্ট/রিফান্ড করুন এবং অ্যামাউন্ট, ডেট, টাইম, মেথড এডিট ও সেভ করুন।'
                          : 'View all own Deposit & Withdrawal history, approve/reject/refund, and edit amount, date, time, or payment method.'}
                      </p>
                    </div>
                  </div>
                  <div className="h-[38px] px-4 rounded-[6px] bg-[#8F4DFF] group-hover:bg-[#9D62FF] text-white text-[12.5px] font-extrabold inline-flex items-center justify-center gap-2 shrink-0 transition-colors">
                    <span>{isBn ? 'হিস্ট্রি ওপেন করুন' : 'Open History'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </div>
                </button>

                {/* MANUAL VERIFICATION SECTION BELOW */}
                <section className="flex flex-col gap-2.5 pt-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[14.5px] font-extrabold text-white">
                      {isBn
                        ? 'ম্যানুয়াল ভেরিফিকেশন কিউ (রিসেন্ট / পেন্ডিং)'
                        : 'Manual Verification Queue (Pending & Recent)'}
                    </h3>
                    {ownTransactions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSubView('history')}
                        className="text-[12px] font-bold text-[#4BB5FF] hover:text-[#7AC8FF] cursor-pointer"
                      >
                        {isBn ? 'সব হিস্ট্রি দেখুন →' : 'View all history →'}
                      </button>
                    )}
                  </div>

                  {pendingOrRecent.length === 0 ? (
                    <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-8 text-center text-[13px] text-[#8E96B0]">
                      {isBn
                        ? 'এখনো কোনো ডিপোজিট বা উইথড্রয়াল রিকোয়েস্ট নেই। উপরের বাটন থেকে তৈরি করুন।'
                        : 'No deposit or withdrawal requests yet. Use Deposit or Admin Withdrawal above to create one.'}
                    </div>
                  ) : (
                    pendingOrRecent.map((tx, idx) => renderTransactionRow(tx, idx))
                  )}
                </section>
              </div>
            </div>
          ) : (
            /* FULL ADMIN FINANCIAL HISTORY VIEW */
            <div className="flex-1 overflow-y-auto dark-scroll p-4 sm:p-6">
              <div className="max-w-[1320px] mx-auto flex flex-col gap-3">
                {/* Search & Filters */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 bg-[#1B2030] border border-[#2D344A] rounded-[8px] p-3">
                  <div className="relative flex-1 lg:max-w-[400px]">
                    <Search className="w-4 h-4 text-[#7D859F] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={historySearch}
                      onChange={(e) => setHistorySearch(e.target.value)}
                      placeholder={
                        isBn
                          ? 'ID, পেমেন্ট মেথড বা ডিটেইলস দিয়ে সার্চ...'
                          : 'Search by ID, method, or details...'
                      }
                      className="w-full h-[36px] pl-9 pr-8 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#8F4DFF] text-[12.5px] font-medium text-white placeholder-[#5B6480] focus:outline-none"
                    />
                    {historySearch && (
                      <button
                        type="button"
                        onClick={() => setHistorySearch('')}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7D859F] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: `All (${counts.total})` },
                        { id: 'pending', label: `Pending (${counts.pending})` },
                        { id: 'deposit', label: `Deposit (${counts.deposits})` },
                        { id: 'withdrawal', label: `Payout (${counts.withdrawals})` },
                        { id: 'succeeded', label: `Succeeded (${counts.succeeded})` },
                        { id: 'failed', label: `Failed (${counts.failed})` },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setHistoryFilter(tab.id)}
                        className={`h-[32px] px-3 rounded-[5px] border text-[11.5px] font-bold cursor-pointer transition-colors ${
                          historyFilter === tab.id
                            ? 'bg-[#8F4DFF] border-[#8F4DFF] text-white'
                            : 'bg-[#151824] border-[#2C3348] text-[#9BA3BC] hover:text-white'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredHistory.length === 0 ? (
                  <div className="bg-[#1E2333] border border-[#2E354B] rounded-[8px] p-10 text-center text-[13px] text-[#8E96B0]">
                    {isBn
                      ? 'এই ফিল্টারে কোনো হিস্ট্রি পাওয়া যায়নি।'
                      : 'No transactions match this search or filter.'}
                  </div>
                ) : (
                  filteredHistory.map((tx, idx) => renderTransactionRow(tx, idx))
                )}
              </div>
            </div>
          )}

          {/* CREATE DEPOSIT / ADMIN WITHDRAWAL TAB MODAL */}
          <AnimatePresence>
            {createTab && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-[130] bg-[#0B0E17]/78 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5"
                onClick={() => setCreateTab(null)}
              >
                <motion.form
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handleSubmitCreate}
                  className="w-full max-w-[780px] max-h-[90vh] bg-[#1E2333] border border-[#343C54] rounded-[10px] shadow-[0_24px_64px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#181C2A] border-b border-[#2D344A] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3">
                      <div
                        className={`w-[38px] h-[38px] rounded-[8px] flex items-center justify-center border ${
                          createTab === 'deposit'
                            ? 'bg-[#16283D] border-[#2C6BA1] text-[#4BB5FF]'
                            : 'bg-[#132920] border-[#0FAF59]/60 text-[#2CE07F]'
                        }`}
                      >
                        {createTab === 'deposit' ? (
                          <ArrowDownToLine className="w-5 h-5" />
                        ) : (
                          <ArrowUpFromLine className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <h3 className="text-[16px] font-extrabold text-white">
                          {createTab === 'deposit'
                            ? isBn
                              ? 'অ্যাডমিন ডিপোজিট রিকোয়েস্ট'
                              : 'Admin Deposit'
                            : isBn
                            ? 'অ্যাডমিন উইথড্রয়াল রিকোয়েস্ট'
                            : 'Admin Withdrawal'}
                        </h3>
                        <p className="text-[11.5px] text-[#8E96B0]">
                          {isBn
                            ? 'যেকোনো পেমেন্ট মেথড ও অ্যামাউন্ট সিলেক্ট করে নিজস্ব অ্যাকাউন্টে যোগ করুন।'
                            : 'Choose any payment method and any amount for your own account.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCreateTab(null)}
                      className="w-[34px] h-[34px] rounded-[6px] bg-[#252B3E] hover:bg-[#343C54] text-[#C8D0E4] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto dark-scroll p-5 flex flex-col gap-4">
                    {/* Category Tabs + Search */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: 'popular', label: 'POPULAR' },
                            { id: 'epay', label: 'E-PAY' },
                            { id: 'crypto', label: 'CRYPTO' },
                          ] as const
                        ).map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setCreateCategory(cat.id)}
                            className={`h-[32px] px-3 rounded-[5px] border text-[11px] font-extrabold cursor-pointer ${
                              createCategory === cat.id
                                ? 'bg-[#0082EE] border-[#0082EE] text-white'
                                : 'bg-[#141824] border-[#2C3348] text-[#9BA3BC] hover:text-white'
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>

                      <div className="relative sm:w-[240px]">
                        <Search className="w-3.5 h-3.5 text-[#7D859F] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={createMethodSearch}
                          onChange={(e) => setCreateMethodSearch(e.target.value)}
                          placeholder="Search method..."
                          className="w-full h-[32px] pl-8 pr-3 rounded-[5px] bg-[#141824] border border-[#2C3348] text-[12px] text-white placeholder-[#5B6480] focus:outline-none focus:border-[#0082EE]"
                        />
                      </div>
                    </div>

                    {/* Method Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 max-h-[200px] overflow-y-auto dark-scroll pr-1">
                      {filteredMethods.map((m) => {
                        const active =
                          !customMethodInput.trim() && selectedMethodName === m.name;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSelectedMethodName(m.name);
                              setCustomMethodInput('');
                            }}
                            className={`p-2.5 rounded-[7px] border flex items-center gap-2 text-left cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#18304B] border-[#0095FF] text-white'
                                : 'bg-[#151926] border-[#2B3247] text-[#C8D0E4] hover:border-[#4A5576]'
                            }`}
                          >
                            <img
                              src={m.icon}
                              alt={m.name}
                              className="w-[24px] h-[24px] object-contain shrink-0"
                            />
                            <span className="text-[11.5px] font-semibold leading-tight truncate">
                              {m.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Inputs */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                          {isBn ? `অ্যামাউন্ট (${sym})` : `Amount (${sym})`}
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0FAF59] text-[14px] font-medium text-white tabular-nums focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                          {isBn ? 'কাস্টম মেথড নাম (ঐচ্ছিক)' : 'Custom Method Name (Optional)'}
                        </label>
                        <input
                          type="text"
                          value={customMethodInput}
                          onChange={(e) => setCustomMethodInput(e.target.value)}
                          placeholder={selectedMethodName}
                          className="w-full h-[40px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5B6480] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                          {isBn ? 'তারিখ (DD.MM.YYYY)' : 'Date (DD.MM.YYYY)'}
                        </label>
                        <input
                          type="text"
                          value={dateInput}
                          onChange={(e) => setDateInput(e.target.value)}
                          placeholder="23.12.2026"
                          className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white tabular-nums focus:outline-none focus:border-[#0095FF]"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                          {isBn ? 'সময় (HH:MM:SS)' : 'Time (HH:MM:SS)'}
                        </label>
                        <input
                          type="text"
                          value={timeInput}
                          onChange={(e) => setTimeInput(e.target.value)}
                          placeholder="14:30:00"
                          className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white tabular-nums focus:outline-none focus:border-[#0095FF]"
                        />
                      </div>

                      {createTab === 'withdrawal' && (
                        <>
                          <div>
                            <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                              Receive Type
                            </label>
                            <select
                              value={receiveTypeInput}
                              onChange={(e) => setReceiveTypeInput(e.target.value)}
                              className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white focus:outline-none focus:border-[#0095FF]"
                            >
                              {DEFAULT_RECEIVE_TYPES.map((rt) => (
                                <option key={rt} value={rt}>
                                  {rt}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                              {isBn ? 'অ্যাকাউন্ট / ওয়ালেট ডিটেইলস' : 'Account / Wallet Details'}
                            </label>
                            <input
                              type="text"
                              value={accountDetailsInput}
                              onChange={(e) => setAccountDetailsInput(e.target.value)}
                              placeholder="ID / Email / Wallet address"
                              className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white placeholder-[#5B6480] focus:outline-none focus:border-[#0095FF]"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="px-5 py-3.5 bg-[#181C2A] border-t border-[#2D344A] flex items-center justify-end gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setCreateTab(null)}
                      className="h-[38px] px-4 rounded-[6px] bg-[#2C3348] hover:bg-[#3A435D] text-white text-[12.5px] font-bold cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className={`h-[38px] px-5 rounded-[6px] text-white text-[12.5px] font-extrabold cursor-pointer ${
                        createTab === 'deposit'
                          ? 'bg-[#0082EE] hover:bg-[#1394FF]'
                          : 'bg-[#0FAF59] hover:bg-[#13C264]'
                      }`}
                    >
                      {createTab === 'deposit'
                        ? isBn
                          ? 'ডিপোজিট রিকোয়েস্ট তৈরি করুন'
                          : 'Create Deposit Request'
                        : isBn
                        ? 'উইথড্রয়াল রিকোয়েস্ট তৈরি করুন'
                        : 'Create Withdrawal Request'}
                    </button>
                  </div>
                </motion.form>
              </motion.div>
            )}
          </AnimatePresence>

          {/* EDIT EXISTING TRANSACTION MODAL */}
          <AnimatePresence>
            {editingTx && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.15 }}
                className="fixed inset-0 z-[135] bg-[#0B0E17]/80 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-5"
                onClick={() => setEditingTx(null)}
              >
                <motion.form
                  initial={{ opacity: 0, scale: 0.96, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 8 }}
                  transition={{ duration: 0.18 }}
                  onClick={(e) => e.stopPropagation()}
                  onSubmit={handleSubmitEdit}
                  className="w-full max-w-[540px] max-h-[90vh] bg-[#1E2333] border border-[#3C4663] rounded-[10px] shadow-[0_24px_64px_rgba(0,0,0,0.75)] flex flex-col overflow-hidden"
                >
                  <div className="px-5 py-4 bg-[#181C2A] border-b border-[#2D344A] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5">
                      <Edit3 className="w-5 h-5 text-[#4BB5FF]" />
                      <div>
                        <h3 className="text-[15.5px] font-extrabold text-white">
                          {isBn ? 'ট্রানজেকশন এডিট করুন' : 'Edit Transaction'}
                        </h3>
                        <p className="text-[11px] text-[#8E96B0]">
                          {editingTx.type === 'deposit' ? 'Deposit' : 'Payout'} •{' '}
                          {isBn
                            ? 'সেভ করলে মেইন Withdrawal ও Payments পেজে আপডেট হবে।'
                            : 'Updates main Withdrawal & Payments history immediately.'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setEditingTx(null)}
                      className="w-[32px] h-[32px] rounded-[6px] bg-[#252B3E] hover:bg-[#343C54] text-[#C8D0E4] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 overflow-y-auto dark-scroll p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Transaction ID
                      </label>
                      <input
                        type="text"
                        required
                        value={editId}
                        onChange={(e) => setEditId(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#2D62FF] text-[13px] font-mono-num text-white focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        {isBn ? `অ্যামাউন্ট (${sym})` : `Amount (${sym})`}
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        required
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#0FAF59] text-[13.5px] font-medium text-white tabular-nums focus:outline-none"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        {isBn ? 'পেমেন্ট / উইথড্রয়াল মেথড' : 'Payment / Withdrawal Method'}
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          required
                          value={editMethod}
                          onChange={(e) => setEditMethod(e.target.value)}
                          className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] focus:border-[#2D62FF] text-[13px] text-white focus:outline-none"
                        />
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) setEditMethod(e.target.value);
                          }}
                          className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[12.5px] text-[#B8C1D9] focus:outline-none"
                        >
                          <option value="">Quick pick method...</option>
                          {ALL_UNIQUE_METHODS.map((m) => (
                            <option key={m.id} value={m.name}>
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        {isBn ? 'তারিখ (DD.MM.YYYY)' : 'Date (DD.MM.YYYY)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white tabular-nums focus:outline-none focus:border-[#2D62FF]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        {isBn ? 'সময় (HH:MM:SS)' : 'Time (HH:MM:SS)'}
                      </label>
                      <input
                        type="text"
                        required
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white tabular-nums focus:outline-none focus:border-[#2D62FF]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                        Status
                      </label>
                      <select
                        value={editStatus}
                        onChange={(e) =>
                          setEditStatus(e.target.value as FinancialTransactionStatus)
                        }
                        className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] font-bold text-white focus:outline-none focus:border-[#2D62FF]"
                      >
                        <option value="pending">Pending</option>
                        <option value="succeeded">Succeeded</option>
                        <option value="failed">Failed</option>
                      </select>
                    </div>

                    {editingTx.type === 'withdrawal' && (
                      <>
                        <div>
                          <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                            Receive Type
                          </label>
                          <input
                            type="text"
                            value={editReceiveType}
                            onChange={(e) => setEditReceiveType(e.target.value)}
                            className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-[#8E96B0] mb-1">
                            Account Details
                          </label>
                          <input
                            type="text"
                            value={editAccountDetails}
                            onChange={(e) => setEditAccountDetails(e.target.value)}
                            className="w-full h-[38px] px-3 rounded-[6px] bg-[#131722] border border-[#323A52] text-[13px] text-white focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>

                  <div className="px-5 py-3.5 bg-[#181C2A] border-t border-[#2D344A] flex items-center justify-end gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setEditingTx(null)}
                      className="h-[38px] px-4 rounded-[6px] bg-[#2C3348] hover:bg-[#3A435D] text-white text-[12.5px] font-bold cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="h-[38px] px-5 rounded-[6px] bg-[#2D62FF] hover:bg-[#3E70FF] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isBn ? 'সেভ করুন' : 'Save Changes'}</span>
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
