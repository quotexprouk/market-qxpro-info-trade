import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Coins,
  CreditCard,
  Plus,
  QrCode,
  RefreshCw,
  Save,
  Server,
  ShieldAlert,
  SlidersHorizontal,
  ToggleLeft,
  ToggleRight,
  Trash2,
  X,
} from 'lucide-react';
import {
  CloudPaymentPolicy,
  DEFAULT_BINANCE_QR_RULES,
  DEFAULT_PAYMENT_POLICY,
  PaymentQrRule,
  sanitizePublicPaymentQrUrl,
  savePaymentPolicy,
} from '../firebase';
import { CryptoPaymentSystemPanel } from './CryptoPaymentSystemPanel';

export type PaymentPolicyTab = 'binance' | 'crypto' | 'limits' | 'server' | 'availability';

interface BinanceServerStatus {
  loaded: boolean;
  configured: boolean;
  payId: string;
  qrUrl: string;
  pollIntervalMs: number;
}

interface PaymentPolicyOverlayProps {
  open: boolean;
  initialTab: PaymentPolicyTab;
  policy: CloudPaymentPolicy;
  serverStatus: BinanceServerStatus;
  isSuperAdmin: boolean;
  onClose: () => void;
}

const TAB_META: Array<{
  id: PaymentPolicyTab;
  title: string;
  subtitle: string;
  accentText: string;
  iconBg: string;
  iconBorder: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'binance',
    title: 'Binance Pay & QR Rules',
    subtitle: 'Manage Pay ID, default QR image, and 10+ amount-based QR codes',
    accentText: 'text-[#4DB8FF]',
    iconBg: 'bg-[#14253B]',
    iconBorder: 'border-[#0095FF]/55',
    icon: <QrCode className="w-4 h-4 text-[#4DB8FF]" />,
  },
  {
    id: 'crypto',
    title: 'Crypto Payment System',
    subtitle: 'Manage on-chain deposit addresses & QR codes (USDT BEP20, TRC20, ERC20, BTC & custom)',
    accentText: 'text-[#F0B90B]',
    iconBg: 'bg-[#2C2410]',
    iconBorder: 'border-[#F0B90B]/55',
    icon: <Coins className="w-4 h-4 text-[#F0B90B]" />,
  },
  {
    id: 'limits',
    title: 'Limits & Fees',
    subtitle: 'Control min/max deposit, withdrawal limits, and fee percentage',
    accentText: 'text-[#2CE07F]',
    iconBg: 'bg-[#132920]',
    iconBorder: 'border-[#0FAF59]/55',
    icon: <SlidersHorizontal className="w-4 h-4 text-[#2CE07F]" />,
  },
  {
    id: 'server',
    title: 'Server & Auto-Verify',
    subtitle: 'Monitor payment server status, polling interval, and order expiry',
    accentText: 'text-[#D8B8FF]',
    iconBg: 'bg-[#211836]',
    iconBorder: 'border-[#A36BFF]/55',
    icon: <Server className="w-4 h-4 text-[#D8B8FF]" />,
  },
  {
    id: 'availability',
    title: 'Availability & Notice',
    subtitle: 'Toggle deposit/withdrawal channels, maintenance mode, and user notice',
    accentText: 'text-[#FFC470]',
    iconBg: 'bg-[#2A2112]',
    iconBorder: 'border-[#F5A623]/55',
    icon: <ShieldAlert className="w-4 h-4 text-[#FFC470]" />,
  },
];

function formatUpdatedAt(ms: number): string {
  if (!ms || ms <= 0) return 'Not saved to cloud yet';
  try {
    return new Date(ms).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Updated';
  }
}

export const PaymentPolicyOverlay: React.FC<PaymentPolicyOverlayProps> = ({
  open,
  initialTab,
  policy,
  serverStatus,
  isSuperAdmin,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<PaymentPolicyTab>(initialTab);
  const [draft, setDraft] = useState<CloudPaymentPolicy>(DEFAULT_PAYMENT_POLICY);
  const [newQrLabel, setNewQrLabel] = useState('');
  const [newQrAmount, setNewQrAmount] = useState('');
  const [newQrUrl, setNewQrUrl] = useState('');
  const [qrFormError, setQrFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setDraft({
      ...policy,
      qrRules: policy.qrRules.map((r) => ({ ...r })),
    });
    setFeedback(null);
    setQrFormError(null);
  }, [open, initialTab, policy]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const handleAddQrRule = () => {
    setQrFormError(null);
    const amountNum = Number(newQrAmount);
    const safeUrl = sanitizePublicPaymentQrUrl(newQrUrl);
    if (!Number.isFinite(amountNum) || amountNum < 1 || amountNum > 1_000_000) {
      setQrFormError('Enter a valid amount between 1 and 1,000,000.');
      return;
    }
    if (!safeUrl) {
      setQrFormError('Enter a valid QR image URL starting with https:// or /assets/.');
      return;
    }
    if (draft.qrRules.length >= 100) {
      setQrFormError('Maximum 100 QR rules allowed.');
      return;
    }
    const cleanAmount = Number(amountNum.toFixed(2));
    const rule: PaymentQrRule = {
      id: `qr_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      label: newQrLabel.trim().slice(0, 60) || `$${cleanAmount} Binance QR`,
      amount: cleanAmount,
      qrUrl: safeUrl,
      enabled: true,
    };
    setDraft((prev) => ({
      ...prev,
      qrRules: [...prev.qrRules, rule].sort((a, b) => a.amount - b.amount),
    }));
    setNewQrLabel('');
    setNewQrAmount('');
    setNewQrUrl('');
    setFeedback(null);
  };

  const handleToggleQrRule = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      qrRules: prev.qrRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)),
    }));
    setFeedback(null);
  };

  const handleDeleteQrRule = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      qrRules: prev.qrRules.filter((r) => r.id !== id),
    }));
    setFeedback(null);
  };

  const handleLoadBuiltinQrRules = () => {
    setDraft((prev) => {
      const existingAmounts = new Set(prev.qrRules.map((r) => Number(r.amount.toFixed(2))));
      const missing = DEFAULT_BINANCE_QR_RULES.filter(
        (rule) => !existingAmounts.has(Number(rule.amount.toFixed(2)))
      ).map((rule) => ({ ...rule }));
      if (missing.length === 0) return prev;
      return {
        ...prev,
        qrRules: [...prev.qrRules, ...missing].sort((a, b) => a.amount - b.amount),
      };
    });
    setFeedback({
      ok: true,
      msg: 'Built-in 10–1000 USDT cropped QR codes loaded. Click Save Policy to sync.',
    });
  };

  const hasMissingBuiltinQr = DEFAULT_BINANCE_QR_RULES.some(
    (b) => !draft.qrRules.some((r) => Math.abs(r.amount - b.amount) < 0.005)
  );

  const previewNewQrUrl = sanitizePublicPaymentQrUrl(newQrUrl);

  const handleResetDefaults = () => {
    setDraft({
      ...DEFAULT_PAYMENT_POLICY,
      qrRules: DEFAULT_BINANCE_QR_RULES.map((r) => ({ ...r })),
    });
    setFeedback({
      ok: true,
      msg: 'Defaults loaded in editor. Click Save Policy to apply globally.',
    });
  };

  const handleSave = async () => {
    if (!isSuperAdmin) return;
    setFeedback(null);

    if (draft.binanceDefaultQrUrl.trim() && !sanitizePublicPaymentQrUrl(draft.binanceDefaultQrUrl)) {
      setActiveTab('binance');
      setFeedback({
        ok: false,
        msg: 'Default QR URL must start with https:// or /assets/.',
      });
      return;
    }
    if (draft.maxDepositAmount < draft.minDepositAmount) {
      setActiveTab('limits');
      setFeedback({
        ok: false,
        msg: 'Max deposit amount must be greater than or equal to min deposit.',
      });
      return;
    }
    if (draft.maxWithdrawalAmount < draft.minWithdrawalAmount) {
      setActiveTab('limits');
      setFeedback({
        ok: false,
        msg: 'Max withdrawal amount must be greater than or equal to min withdrawal.',
      });
      return;
    }

    setSaving(true);
    try {
      await savePaymentPolicy({
        binancePayId: draft.binancePayId,
        binanceDefaultQrUrl: draft.binanceDefaultQrUrl,
        qrRules: draft.qrRules,
        autoVerifyEnabled: draft.autoVerifyEnabled,
        pollIntervalSec: draft.pollIntervalSec,
        orderExpiryMinutes: draft.orderExpiryMinutes,
        minDepositAmount: draft.minDepositAmount,
        maxDepositAmount: draft.maxDepositAmount,
        minWithdrawalAmount: draft.minWithdrawalAmount,
        maxWithdrawalAmount: draft.maxWithdrawalAmount,
        withdrawalFeePercent: draft.withdrawalFeePercent,
        depositsEnabled: draft.depositsEnabled,
        withdrawalsEnabled: draft.withdrawalsEnabled,
        binancePayEnabled: draft.binancePayEnabled,
        maintenanceMode: draft.maintenanceMode,
        paymentNotice: draft.paymentNotice,
      });
      setFeedback({
        ok: true,
        msg: 'Payment Policy saved & synced live to all devices.',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save payment policy.';
      const friendly = msg.includes('SUPER_ADMIN_ONLY')
        ? 'Only verified Super Admins can update Payment Policy.'
        : msg.includes('permission') || msg.includes('PERMISSION_DENIED')
        ? 'Firestore rules denied write. Ensure Super Admin email is verified and rules are deployed.'
        : msg.slice(0, 180);
      setFeedback({ ok: false, msg: friendly });
    } finally {
      setSaving(false);
    }
  };

  const activeMeta = TAB_META.find((t) => t.id === activeTab) ?? TAB_META[0];

  const renderToggleRow = (
    label: string,
    description: string,
    value: boolean,
    onChange: (next: boolean) => void,
    activeColor = 'text-[#2CE07F]',
    warningWhenTrue = false
  ) => (
    <div className="rounded-[8px] bg-[#181C29] border border-[#2C3348] px-4 py-3.5 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-[13px] font-extrabold text-white">{label}</div>
        <p className="text-[11.5px] text-[#8E96B0] mt-0.5 leading-relaxed">{description}</p>
      </div>
      <button
        type="button"
        disabled={!isSuperAdmin}
        onClick={() => {
          onChange(!value);
          setFeedback(null);
        }}
        className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border text-[11.5px] font-extrabold transition-colors cursor-pointer disabled:opacity-50 ${
          value
            ? warningWhenTrue
              ? 'bg-[#DE4A3F]/18 border-[#EC5543]/55 text-[#FF8C82]'
              : 'bg-[#0FAF59]/18 border-[#0FAF59]/55 ' + activeColor
            : 'bg-[#252B3E] border-[#363F5B] text-[#9BA3BC]'
        }`}
      >
        {value ? (
          <ToggleRight className="w-4 h-4 shrink-0" />
        ) : (
          <ToggleLeft className="w-4 h-4 shrink-0" />
        )}
        <span>{value ? 'ON' : 'OFF'}</span>
      </button>
    </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="keep-light-text fixed inset-0 z-[118] bg-[#151824] flex flex-col overflow-hidden"
        >
          {/* Sticky Top Bar */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1260px] mx-auto flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[40px] h-[40px] rounded-[9px] bg-[#14253B] border border-[#0095FF]/55 flex items-center justify-center shrink-0">
                  <CreditCard className="w-5 h-5 text-[#4DB8FF]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[16px] sm:text-[18px] font-extrabold text-white truncate">
                      Payment Policy
                    </h2>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#8F4DFF]/20 border border-[#A36BFF]/45 text-[#D8B8FF] text-[10px] font-extrabold uppercase">
                      {isSuperAdmin ? 'Super Admin Control' : 'Read Only'}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-[#8E96B0] truncate">
                    Last updated: {formatUpdatedAt(policy.updatedAtMs)}
                    {policy.updatedByEmail ? ` • ${policy.updatedByEmail}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isSuperAdmin && activeTab !== 'crypto' && (
                  <>
                    <button
                      type="button"
                      onClick={handleResetDefaults}
                      disabled={saving}
                      className="h-[38px] px-3 rounded-[7px] bg-[#252B3E] hover:bg-[#313954] border border-[#363F5B] text-[#DCE1EE] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Defaults</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSave()}
                      disabled={saving}
                      className="h-[38px] px-4 rounded-[7px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <Save className="w-4 h-4" />
                      <span>{saving ? 'Saving...' : 'Save Policy'}</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Payment Policy"
                  className="w-[38px] h-[38px] rounded-[7px] bg-[#252B3E] hover:bg-[#EC5543]/20 border border-[#363F5B] hover:border-[#EC5543]/60 text-[#D6DBE8] hover:text-[#FF7A70] flex items-center justify-center cursor-pointer transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </header>

          {/* Tabs Bar */}
          <div className="shrink-0 bg-[#181C29] border-b border-[#2C3348] px-4 sm:px-6 py-2.5 overflow-x-auto no-scrollbar">
            <div className="max-w-[1260px] mx-auto flex items-center gap-2 min-w-max">
              {TAB_META.map((tab) => {
                const isActive = tab.id === activeTab;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`h-[36px] px-3.5 rounded-[7px] border text-[12px] font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
                      isActive
                        ? 'bg-[#212636] border-[#0095FF]/70 text-white'
                        : 'bg-transparent border-[#2C3348] text-[#8E96B0] hover:text-white hover:bg-[#212636]/60'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Body */}
          <main className="flex-1 overflow-y-auto dark-scroll px-4 py-5 sm:p-6">
            <div className="max-w-[1260px] mx-auto flex flex-col gap-4 pb-8">
              {!isSuperAdmin && (
                <div className="rounded-[8px] bg-[#2A2112] border border-[#F5A623]/55 px-4 py-3 text-[12.5px] font-bold text-[#FFC470] flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>
                    Read-only view. Only verified Super Admins can modify and save global Payment Policy settings.
                  </span>
                </div>
              )}

              {feedback && (
                <div
                  className={`rounded-[8px] border px-4 py-3 text-[12.5px] font-bold flex items-center gap-2.5 ${
                    feedback.ok
                      ? 'bg-[#0FAF59]/15 border-[#0FAF59]/50 text-[#2CE07F]'
                      : 'bg-[#DE4A3F]/15 border-[#EC5543]/50 text-[#FF8C82]'
                  }`}
                >
                  {feedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{feedback.msg}</span>
                </div>
              )}

              <div className="rounded-[10px] bg-[#212636] border border-[#2E354B] p-4 sm:p-6 flex flex-col gap-5">
                <div className="flex items-center gap-3 pb-4 border-b border-[#2C3348]">
                  <div
                    className={`w-[40px] h-[40px] rounded-[8px] ${activeMeta.iconBg} border ${activeMeta.iconBorder} flex items-center justify-center shrink-0`}
                  >
                    {activeMeta.icon}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-[15.5px] font-extrabold text-white">{activeMeta.title}</h3>
                    <p className="text-[12px] text-[#8E96B0]">{activeMeta.subtitle}</p>
                  </div>
                </div>

                {/* TAB 1: BINANCE PAY & QR RULES */}
                {activeTab === 'binance' && (
                  <div className="flex flex-col gap-5">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#AEB6CC]">
                          Binance Pay ID Override
                        </span>
                        <input
                          type="text"
                          value={draft.binancePayId}
                          disabled={!isSuperAdmin}
                          maxLength={64}
                          onChange={(e) => {
                            setDraft((prev) => ({ ...prev, binancePayId: e.target.value }));
                            setFeedback(null);
                          }}
                          placeholder={serverStatus.payId || 'Leave empty to use server Pay ID'}
                          className="h-[42px] px-3.5 rounded-[7px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#5B6480] focus:outline-none disabled:opacity-60"
                        />
                        <span className="text-[11px] text-[#8E96B0]">
                          Server fallback: {serverStatus.payId || 'Not set'}
                        </span>
                      </label>

                      <label className="flex flex-col gap-1.5">
                        <span className="text-[11.5px] font-extrabold uppercase tracking-[0.04em] text-[#AEB6CC]">
                          Default Binance QR Image URL
                        </span>
                        <input
                          type="url"
                          value={draft.binanceDefaultQrUrl}
                          disabled={!isSuperAdmin}
                          maxLength={500}
                          onChange={(e) => {
                            setDraft((prev) => ({ ...prev, binanceDefaultQrUrl: e.target.value }));
                            setFeedback(null);
                          }}
                          placeholder={serverStatus.qrUrl || 'https://... or /assets/...'}
                          className="h-[42px] px-3.5 rounded-[7px] bg-[#141824] border border-[#323A52] focus:border-[#0095FF] text-[13px] font-semibold text-white placeholder-[#5B6480] focus:outline-none disabled:opacity-60"
                        />
                        <span className="text-[11px] text-[#8E96B0]">
                          Used when no amount-specific QR rule matches the order.
                        </span>
                      </label>
                    </div>

                    {/* Add Amount-Specific QR Rule */}
                    {isSuperAdmin && (
                      <div className="rounded-[9px] bg-[#181C29] border border-[#2C3348] p-4 flex flex-col gap-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="text-[13px] font-extrabold text-white">
                            Add Amount-Specific QR Code ({draft.qrRules.length}/100)
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] text-[#8E96B0]">
                              Supports 10+ exact-amount QR images
                            </span>
                            {hasMissingBuiltinQr && (
                              <button
                                type="button"
                                onClick={handleLoadBuiltinQrRules}
                                className="h-[26px] px-2.5 rounded-[5px] bg-[#14253B] hover:bg-[#1A3352] border border-[#0095FF]/55 text-[#4DB8FF] text-[10.5px] font-extrabold cursor-pointer transition-colors"
                              >
                                Load 10–1000 USDT QR
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
                          <input
                            type="text"
                            value={newQrLabel}
                            onChange={(e) => setNewQrLabel(e.target.value)}
                            maxLength={60}
                            placeholder="Label (e.g. $20 Deposit QR)"
                            className="md:col-span-3 h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white placeholder-[#5B6480] focus:outline-none"
                          />
                          <input
                            type="number"
                            min={1}
                            max={1000000}
                            step="0.01"
                            value={newQrAmount}
                            onChange={(e) => setNewQrAmount(e.target.value)}
                            placeholder="Amount (USDT)"
                            className="md:col-span-2 h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] font-mono-num text-white placeholder-[#5B6480] focus:outline-none"
                          />
                          <input
                            type="url"
                            value={newQrUrl}
                            onChange={(e) => setNewQrUrl(e.target.value)}
                            maxLength={500}
                            placeholder="QR Image URL (https://... or /assets/...)"
                            className="md:col-span-5 h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[12.5px] text-white placeholder-[#5B6480] focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={handleAddQrRule}
                            className="md:col-span-2 h-[40px] px-3 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12px] font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Plus className="w-4 h-4" />
                            <span>Add QR</span>
                          </button>
                        </div>
                        {previewNewQrUrl && (
                          <div className="flex items-center gap-2.5 pt-1">
                            <div className="w-[46px] h-[46px] rounded-[6px] bg-white p-1 flex items-center justify-center shrink-0">
                              <img
                                src={previewNewQrUrl}
                                alt="New QR preview"
                                className="w-full h-full object-contain rounded-[3px]"
                              />
                            </div>
                            <span className="text-[11px] text-[#8E96B0] truncate">
                              Preview ready • {previewNewQrUrl}
                            </span>
                          </div>
                        )}
                        {qrFormError && (
                          <div className="text-[11.5px] font-bold text-[#FF8C82]">{qrFormError}</div>
                        )}
                      </div>
                    )}

                    {/* QR Rules List */}
                    <div className="flex flex-col gap-2.5">
                      <div className="text-[12px] font-extrabold uppercase tracking-[0.04em] text-[#8E96B0]">
                        Configured QR Rules ({draft.qrRules.length})
                      </div>
                      {draft.qrRules.length === 0 ? (
                        <div className="rounded-[8px] bg-[#181C29] border border-dashed border-[#343C54] px-4 py-8 text-center text-[12.5px] text-[#8E96B0]">
                          No amount-specific QR rules yet. All Binance Pay orders will use the default QR URL.
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {draft.qrRules.map((rule) => (
                            <div
                              key={rule.id}
                              className={`rounded-[8px] bg-[#181C29] border p-3 flex items-center gap-3 ${
                                rule.enabled ? 'border-[#2C3348]' : 'border-[#2C3348]/60 opacity-60'
                              }`}
                            >
                              <div className="w-[54px] h-[54px] rounded-[6px] bg-white p-1 flex items-center justify-center shrink-0">
                                <img
                                  src={rule.qrUrl}
                                  alt={rule.label}
                                  className="w-full h-full object-contain rounded-[3px]"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-[13px] font-extrabold text-white truncate">
                                    {rule.label}
                                  </span>
                                  <span className="px-1.5 py-[1px] rounded-[4px] bg-[#0095FF]/20 border border-[#0095FF]/45 text-[#4DB8FF] text-[10.5px] font-mono-num font-extrabold shrink-0">
                                    ${rule.amount}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[#8E96B0] truncate mt-0.5">
                                  {rule.qrUrl}
                                </div>
                              </div>
                              {isSuperAdmin && (
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleQrRule(rule.id)}
                                    title={rule.enabled ? 'Disable QR rule' : 'Enable QR rule'}
                                    className={`h-[30px] px-2 rounded-[5px] border text-[10.5px] font-extrabold cursor-pointer transition-colors ${
                                      rule.enabled
                                        ? 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]'
                                        : 'bg-[#252B3E] border-[#363F5B] text-[#9BA3BC]'
                                    }`}
                                  >
                                    {rule.enabled ? 'ON' : 'OFF'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteQrRule(rule.id)}
                                    aria-label={`Remove ${rule.label}`}
                                    className="w-[30px] h-[30px] rounded-[5px] bg-[#2D181B] hover:bg-[#EC5543]/25 border border-[#EC5543]/45 text-[#FF8C82] flex items-center justify-center cursor-pointer transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* TAB 2: CRYPTO PAYMENT SYSTEM (WALLET ADDRESSES & QR SETS) */}
                {activeTab === 'crypto' && (
                  <CryptoPaymentSystemPanel isSuperAdmin={isSuperAdmin} />
                )}

                {/* TAB 3: LIMITS & FEES */}
                {activeTab === 'limits' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                      <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                        Min Deposit (USD)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        step="1"
                        disabled={!isSuperAdmin}
                        value={draft.minDepositAmount}
                        onChange={(e) => {
                          setDraft((prev) => ({
                            ...prev,
                            minDepositAmount: Number(e.target.value) || 1,
                          }));
                          setFeedback(null);
                        }}
                        className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                      <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                        Max Deposit (USD)
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={1000000}
                        step="1"
                        disabled={!isSuperAdmin}
                        value={draft.maxDepositAmount}
                        onChange={(e) => {
                          setDraft((prev) => ({
                            ...prev,
                            maxDepositAmount: Number(e.target.value) || 10,
                          }));
                          setFeedback(null);
                        }}
                        className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                      <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                        Withdrawal Fee (%)
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        step="0.5"
                        disabled={!isSuperAdmin}
                        value={draft.withdrawalFeePercent}
                        onChange={(e) => {
                          setDraft((prev) => ({
                            ...prev,
                            withdrawalFeePercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                          }));
                          setFeedback(null);
                        }}
                        className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                      <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                        Min Withdrawal (USD)
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={100000}
                        step="1"
                        disabled={!isSuperAdmin}
                        value={draft.minWithdrawalAmount}
                        onChange={(e) => {
                          setDraft((prev) => ({
                            ...prev,
                            minWithdrawalAmount: Number(e.target.value) || 1,
                          }));
                          setFeedback(null);
                        }}
                        className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                      <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                        Max Withdrawal (USD)
                      </span>
                      <input
                        type="number"
                        min={10}
                        max={1000000}
                        step="1"
                        disabled={!isSuperAdmin}
                        value={draft.maxWithdrawalAmount}
                        onChange={(e) => {
                          setDraft((prev) => ({
                            ...prev,
                            maxWithdrawalAmount: Number(e.target.value) || 10,
                          }));
                          setFeedback(null);
                        }}
                        className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                      />
                    </label>
                  </div>
                )}

                {/* TAB 3: SERVER & AUTO-VERIFY */}
                {activeTab === 'server' && (
                  <div className="flex flex-col gap-4">
                    <div className="rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-[12.5px] font-extrabold text-white">
                          Binance Pay Server API Connection
                        </div>
                        <p className="text-[11.5px] text-[#8E96B0] mt-0.5">
                          Managed securely via server environment variables. No secret keys are exposed in the browser.
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1.5 rounded-[6px] border text-[11.5px] font-extrabold inline-flex items-center gap-1.5 ${
                          serverStatus.configured
                            ? 'bg-[#0FAF59]/18 border-[#0FAF59]/55 text-[#2CE07F]'
                            : 'bg-[#F5A623]/18 border-[#F5A623]/55 text-[#FFC470]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>
                          {!serverStatus.loaded
                            ? 'Checking...'
                            : serverStatus.configured
                            ? 'Connected'
                            : 'Not Configured'}
                        </span>
                      </span>
                    </div>

                    {renderToggleRow(
                      'Automatic Payment Verification',
                      'Automatically polls the payment verification server while users are on the Complete Payment page.',
                      draft.autoVerifyEnabled,
                      (next) => setDraft((prev) => ({ ...prev, autoVerifyEnabled: next }))
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                        <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                          Poll Interval (Seconds)
                        </span>
                        <input
                          type="number"
                          min={4}
                          max={60}
                          step="1"
                          disabled={!isSuperAdmin}
                          value={draft.pollIntervalSec}
                          onChange={(e) => {
                            setDraft((prev) => ({
                              ...prev,
                              pollIntervalSec: Math.round(
                                Math.max(4, Math.min(60, Number(e.target.value) || 6))
                              ),
                            }));
                            setFeedback(null);
                          }}
                          className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                        />
                        <span className="text-[11px] text-[#8E96B0]">Recommended: 6 seconds</span>
                      </label>

                      <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                        <span className="text-[11px] font-extrabold uppercase text-[#8E96B0]">
                          Order Expiry Window (Minutes)
                        </span>
                        <input
                          type="number"
                          min={15}
                          max={360}
                          step="5"
                          disabled={!isSuperAdmin}
                          value={draft.orderExpiryMinutes}
                          onChange={(e) => {
                            setDraft((prev) => ({
                              ...prev,
                              orderExpiryMinutes: Math.round(
                                Math.max(15, Math.min(360, Number(e.target.value) || 180))
                              ),
                            }));
                            setFeedback(null);
                          }}
                          className="h-[42px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[14px] font-mono-num font-bold text-white focus:outline-none disabled:opacity-60"
                        />
                        <span className="text-[11px] text-[#8E96B0]">
                          Current: {Math.floor(draft.orderExpiryMinutes / 60)}h {draft.orderExpiryMinutes % 60}m
                        </span>
                      </label>
                    </div>
                  </div>
                )}

                {/* TAB 4: AVAILABILITY & NOTICE */}
                {activeTab === 'availability' && (
                  <div className="flex flex-col gap-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      {renderToggleRow(
                        'Deposits Enabled',
                        'Allow users to initiate new deposit orders.',
                        draft.depositsEnabled,
                        (next) => setDraft((prev) => ({ ...prev, depositsEnabled: next }))
                      )}
                      {renderToggleRow(
                        'Withdrawals Enabled',
                        'Allow users to submit withdrawal requests.',
                        draft.withdrawalsEnabled,
                        (next) => setDraft((prev) => ({ ...prev, withdrawalsEnabled: next }))
                      )}
                      {renderToggleRow(
                        'Binance Pay Channel',
                        'Keep Binance Pay active for deposits and auto-verification.',
                        draft.binancePayEnabled,
                        (next) => setDraft((prev) => ({ ...prev, binancePayEnabled: next }))
                      )}
                      {renderToggleRow(
                        'Payment Maintenance Mode',
                        'Display a maintenance notice across the payment screen.',
                        draft.maintenanceMode,
                        (next) => setDraft((prev) => ({ ...prev, maintenanceMode: next })),
                        'text-[#FF8C82]',
                        true
                      )}
                    </div>

                    <label className="flex flex-col gap-1.5 rounded-[8px] bg-[#181C29] border border-[#2C3348] p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11.5px] font-extrabold uppercase text-[#AEB6CC]">
                          Global Payment Notice Banner
                        </span>
                        <span className="text-[11px] font-mono-num text-[#8E96B0]">
                          {draft.paymentNotice.length}/400
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={400}
                        disabled={!isSuperAdmin}
                        value={draft.paymentNotice}
                        onChange={(e) => {
                          setDraft((prev) => ({ ...prev, paymentNotice: e.target.value }));
                          setFeedback(null);
                        }}
                        placeholder="Optional message shown to users on the Complete Payment page..."
                        className="p-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#0095FF] text-[13px] text-white placeholder-[#5B6480] focus:outline-none resize-none disabled:opacity-60"
                      />
                    </label>
                  </div>
                )}
              </div>
            </div>
          </main>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
