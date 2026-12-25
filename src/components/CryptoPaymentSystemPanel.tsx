import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Edit3,
  Plus,
  RefreshCw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  compressCryptoQrFile,
  CryptoWalletRecord,
  DEFAULT_CRYPTO_WALLETS,
  deleteCryptoWallet,
  sanitizeCryptoQrImage,
  saveCryptoWallet,
  seedDefaultCryptoWallets,
  subscribeCryptoWallets,
} from '../firebase';

interface CryptoPaymentSystemPanelProps {
  isSuperAdmin: boolean;
}

interface WalletFormState {
  walletId: string;
  asset: string;
  network: string;
  networkLabel: string;
  address: string;
  qrImage: string;
  contractEnding: string;
  minDepositText: string;
  note: string;
  sortOrder: string;
  enabled: boolean;
}

const EMPTY_FORM: WalletFormState = {
  walletId: '',
  asset: 'USDT',
  network: '',
  networkLabel: '',
  address: '',
  qrImage: '',
  contractEnding: '',
  minDepositText: 'More than 0.01 USDT',
  note: '',
  sortOrder: '50',
  enabled: true,
};

function makeWalletId(asset: string, network: string): string {
  const clean = `${asset}_${network}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return clean || `wallet_${Date.now()}`;
}

export const CryptoPaymentSystemPanel: React.FC<CryptoPaymentSystemPanelProps> = ({
  isSuperAdmin,
}) => {
  const [wallets, setWallets] = useState<CryptoWalletRecord[]>(DEFAULT_CRYPTO_WALLETS);
  const [isFromCloud, setIsFromCloud] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<WalletFormState>(EMPTY_FORM);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewQr, setPreviewQr] = useState<{ title: string; src: string } | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeCryptoWallets(
      (list, fromCloud) => {
        setWallets(list);
        setIsFromCloud(fromCloud);
      },
      () => {
        // Silently keep defaults if rules are syncing
      }
    );
    return () => unsub();
  }, []);

  const handleCopy = (id: string, text: string) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const openNewForm = () => {
    setFeedback(null);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      sortOrder: String(Math.min(990, (wallets.length + 1) * 10)),
    });
    setFormOpen(true);
  };

  const openEditForm = (wallet: CryptoWalletRecord) => {
    setFeedback(null);
    setEditingId(wallet.walletId);
    setForm({
      walletId: wallet.walletId,
      asset: wallet.asset,
      network: wallet.network,
      networkLabel: wallet.networkLabel,
      address: wallet.address,
      qrImage: wallet.qrImage,
      contractEnding: wallet.contractEnding,
      minDepositText: wallet.minDepositText,
      note: wallet.note,
      sortOrder: String(wallet.sortOrder),
      enabled: wallet.enabled,
    });
    setFormOpen(true);
  };

  const handleQrFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFeedback(null);
    setUploadingQr(true);
    try {
      const compressed = await compressCryptoQrFile(file);
      setForm((prev) => ({ ...prev, qrImage: compressed }));
      setFeedback({ ok: true, msg: 'QR image uploaded and compressed. Click Save Wallet to publish live.' });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message : 'Failed to process QR image.',
      });
    } finally {
      setUploadingQr(false);
    }
  };

  const handleSaveWallet = async () => {
    if (!isSuperAdmin) return;
    setFeedback(null);
    const asset = form.asset.trim().toUpperCase();
    const network = form.network.trim().toUpperCase();
    const address = form.address.trim();
    if (!asset || !network || !address) {
      setFeedback({ ok: false, msg: 'Asset, Network code, and Deposit Address are required.' });
      return;
    }
    const qrCheck = form.qrImage.trim() ? sanitizeCryptoQrImage(form.qrImage) : '';
    if (form.qrImage.trim() && !qrCheck) {
      setFeedback({
        ok: false,
        msg: 'QR image must be an https:// URL, /assets/ path, or an uploaded PNG/JPG/WebP image.',
      });
      return;
    }

    const walletId = editingId || form.walletId.trim() || makeWalletId(asset, network);
    setSaving(true);
    try {
      await saveCryptoWallet({
        walletId,
        asset,
        network,
        networkLabel: form.networkLabel.trim() || network,
        address,
        qrImage: qrCheck,
        contractEnding: form.contractEnding.trim(),
        minDepositText: form.minDepositText.trim(),
        note: form.note.trim(),
        enabled: form.enabled,
        sortOrder: Number(form.sortOrder) || 50,
      });
      setFormOpen(false);
      setEditingId(null);
      setFeedback({
        ok: true,
        msg: `${asset} (${network}) saved & synced live to all deposit screens.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save wallet.';
      setFeedback({
        ok: false,
        msg: msg.includes('PERMISSION_DENIED')
          ? 'Firestore permission denied. Verify Super Admin email and try again.'
          : msg.slice(0, 180),
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleEnabled = async (wallet: CryptoWalletRecord) => {
    if (!isSuperAdmin) return;
    setBusyId(wallet.walletId);
    setFeedback(null);
    try {
      await saveCryptoWallet({
        walletId: wallet.walletId,
        asset: wallet.asset,
        network: wallet.network,
        networkLabel: wallet.networkLabel,
        address: wallet.address,
        qrImage: wallet.qrImage,
        contractEnding: wallet.contractEnding,
        minDepositText: wallet.minDepositText,
        note: wallet.note,
        enabled: !wallet.enabled,
        sortOrder: wallet.sortOrder,
      });
      setFeedback({
        ok: true,
        msg: `${wallet.asset} (${wallet.network}) turned ${!wallet.enabled ? 'ON' : 'OFF'} live.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message.slice(0, 160) : 'Failed to update status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (wallet: CryptoWalletRecord) => {
    if (!isSuperAdmin) return;
    setBusyId(wallet.walletId);
    setFeedback(null);
    try {
      await deleteCryptoWallet(wallet.walletId);
      setConfirmDeleteId(null);
      setFeedback({ ok: true, msg: `${wallet.asset} (${wallet.network}) removed.` });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message.slice(0, 160) : 'Failed to delete wallet.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSyncDefaults = async () => {
    if (!isSuperAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      await seedDefaultCryptoWallets();
      setFeedback({
        ok: true,
        msg: 'All 4 default Binance crypto QR & address sets saved to cloud.',
      });
    } catch (err) {
      setFeedback({
        ok: false,
        msg: err instanceof Error ? err.message.slice(0, 160) : 'Failed to load defaults.',
      });
    } finally {
      setSaving(false);
    }
  };

  const safePreviewFormQr = sanitizeCryptoQrImage(form.qrImage);

  return (
    <div className="flex flex-col gap-5">
      {/* Status & Actions Bar */}
      <div className="rounded-[9px] bg-[#181C29] border border-[#2C3348] p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-[38px] h-[38px] rounded-[8px] bg-[#2C2410] border border-[#F0B90B]/50 flex items-center justify-center shrink-0">
            <Coins className="w-[18px] h-[18px] text-[#F0B90B]" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13.5px] font-extrabold text-white">
                {wallets.filter((w) => w.enabled).length} Active Crypto Networks
              </span>
              <span
                className={`px-2 py-[1px] rounded-full text-[10px] font-extrabold uppercase border ${
                  isFromCloud
                    ? 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]'
                    : 'bg-[#F0B90B]/15 border-[#F0B90B]/45 text-[#F0B90B]'
                }`}
              >
                {isFromCloud ? 'Live Cloud Synced' : 'Built-in 4 Defaults'}
              </span>
            </div>
            <p className="text-[11.5px] text-[#8E96B0] mt-0.5">
              Changes saved here immediately update the QR code &amp; deposit address shown to users in Binance / Crypto Deposits.
            </p>
          </div>
        </div>

        {isSuperAdmin && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void handleSyncDefaults()}
              disabled={saving}
              className="h-[36px] px-3 rounded-[7px] bg-[#252B3E] hover:bg-[#313954] border border-[#363F5B] text-[#DCE1EE] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${saving ? 'animate-spin' : ''}`} />
              <span>Sync 4 Defaults</span>
            </button>
            <button
              type="button"
              onClick={openNewForm}
              disabled={saving}
              className="h-[36px] px-3.5 rounded-[7px] bg-[#F0B90B] hover:bg-[#F7C628] text-[#0B0E11] text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
            >
              <Plus className="w-4 h-4" />
              <span>Add New QR &amp; Address</span>
            </button>
          </div>
        )}
      </div>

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

      {/* Add / Edit Wallet Form */}
      {isSuperAdmin && formOpen && (
        <div className="rounded-[10px] bg-[#181C29] border border-[#F0B90B]/45 p-4 sm:p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#2C3348]">
            <h4 className="text-[14px] font-extrabold text-white">
              {editingId ? `Edit Wallet Set — ${form.asset} (${form.network})` : 'Add New Crypto QR & Deposit Address'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
              className="w-[30px] h-[30px] rounded-[6px] bg-[#252B3E] hover:bg-[#313954] text-[#9BA3BC] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">Asset *</span>
              <input
                type="text"
                maxLength={20}
                value={form.asset}
                onChange={(e) => setForm((p) => ({ ...p, asset: e.target.value.toUpperCase() }))}
                placeholder="USDT, BTC, ETH"
                className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] font-bold text-white focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">Network Code *</span>
              <input
                type="text"
                maxLength={30}
                value={form.network}
                onChange={(e) => setForm((p) => ({ ...p, network: e.target.value.toUpperCase() }))}
                placeholder="BSC, TRX, ETH, BTC"
                className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] font-bold text-white focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 sm:col-span-2">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">Network Full Label *</span>
              <input
                type="text"
                maxLength={60}
                value={form.networkLabel}
                onChange={(e) => setForm((p) => ({ ...p, networkLabel: e.target.value }))}
                placeholder="BNB Smart Chain (BEP20)"
                className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] text-white focus:outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <label className="flex flex-col gap-1 lg:col-span-6">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">
                Deposit Wallet Address *
              </span>
              <input
                type="text"
                maxLength={160}
                value={form.address}
                onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
                placeholder="0x... or T... or 1..."
                className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] font-mono-num text-white focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 lg:col-span-2">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">Contract Ending</span>
              <input
                type="text"
                maxLength={20}
                value={form.contractEnding}
                onChange={(e) => setForm((p) => ({ ...p, contractEnding: e.target.value }))}
                placeholder="97955"
                className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] font-mono-num text-white focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 lg:col-span-3">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">Min Deposit Text</span>
              <input
                type="text"
                maxLength={60}
                value={form.minDepositText}
                onChange={(e) => setForm((p) => ({ ...p, minDepositText: e.target.value }))}
                placeholder="More than 0.01 USDT"
                className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] text-white focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 lg:col-span-1">
              <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">Order</span>
              <input
                type="number"
                min={0}
                max={1000}
                value={form.sortOrder}
                onChange={(e) => setForm((p) => ({ ...p, sortOrder: e.target.value }))}
                className="h-[40px] px-2 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[13px] font-mono-num text-white focus:outline-none"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="text-[11px] font-extrabold uppercase text-[#AEB6CC]">
              Optional Network Info Note
            </span>
            <input
              type="text"
              maxLength={240}
              value={form.note}
              onChange={(e) => setForm((p) => ({ ...p, note: e.target.value }))}
              placeholder='e.g. Binance supports deposits from all BTC addresses (starting with "1", "3", "bc1p" and "bc1q")'
              className="h-[40px] px-3 rounded-[6px] bg-[#121622] border border-[#323A52] focus:border-[#F0B90B] text-[12.5px] text-white focus:outline-none"
            />
          </label>

          {/* QR Image Upload OR URL */}
          <div className="rounded-[8px] bg-[#121622] border border-[#2C3348] p-3.5 flex flex-wrap items-center gap-4">
            <div className="w-[74px] h-[74px] rounded-[8px] bg-white p-1.5 flex items-center justify-center shrink-0 border border-[#323A52]">
              {safePreviewFormQr ? (
                <img
                  src={safePreviewFormQr}
                  alt="QR Preview"
                  className="w-full h-full object-contain"
                />
              ) : (
                <span className="text-[10px] font-bold text-[#64748B] text-center leading-tight">
                  No QR Yet
                </span>
              )}
            </div>

            <div className="flex-1 min-w-[220px] flex flex-col gap-2">
              <div className="text-[11.5px] font-extrabold uppercase text-[#AEB6CC]">
                QR Code Image (Upload or URL)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={form.qrImage.startsWith('data:') ? '' : form.qrImage}
                  onChange={(e) => setForm((p) => ({ ...p, qrImage: e.target.value }))}
                  placeholder={
                    form.qrImage.startsWith('data:')
                      ? 'Uploaded QR image ready (click Upload to replace)'
                      : '/assets/crypto-qr/... or https://...'
                  }
                  className="flex-1 min-w-[180px] h-[38px] px-3 rounded-[6px] bg-[#181C29] border border-[#323A52] focus:border-[#F0B90B] text-[12px] text-white placeholder-[#64708F] focus:outline-none"
                />
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => void handleQrFileChange(e)}
                />
                <button
                  type="button"
                  disabled={uploadingQr}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-[38px] px-3.5 rounded-[6px] bg-[#14253B] hover:bg-[#1B3352] border border-[#0095FF]/55 text-[#4DB8FF] text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingQr ? 'Processing...' : 'Upload QR'}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer text-[12.5px] font-bold text-[#DCE1EE]">
              <input
                type="checkbox"
                checked={form.enabled}
                onChange={(e) => setForm((p) => ({ ...p, enabled: e.target.checked }))}
                className="w-4 h-4 accent-[#0FAF59]"
              />
              <span>Active (visible to users in Deposit)</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setFormOpen(false);
                  setEditingId(null);
                }}
                className="h-[38px] px-4 rounded-[7px] bg-[#252B3E] hover:bg-[#313954] text-[#DCE1EE] text-[12px] font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveWallet()}
                className="h-[38px] px-5 rounded-[7px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Save Wallet'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Configured Crypto Wallets Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {wallets.map((wallet) => {
          const isBusy = busyId === wallet.walletId;
          const prefix = wallet.address.slice(0, 6);
          const middle = wallet.address.slice(6, Math.max(6, wallet.address.length - 6));
          const suffix = wallet.address.length > 12 ? wallet.address.slice(-6) : '';
          return (
            <div
              key={wallet.walletId}
              className={`rounded-[9px] bg-[#181C29] border p-4 flex flex-col gap-3 transition-colors ${
                wallet.enabled ? 'border-[#2C3348]' : 'border-[#2C3348]/50 opacity-65'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() =>
                    wallet.qrImage &&
                    setPreviewQr({
                      title: `${wallet.asset} — ${wallet.networkLabel}`,
                      src: wallet.qrImage,
                    })
                  }
                  className="w-[74px] h-[74px] rounded-[8px] bg-white p-1.5 flex items-center justify-center shrink-0 cursor-zoom-in border border-[#323A52]"
                  title="Click to enlarge QR"
                >
                  {wallet.qrImage ? (
                    <img
                      src={wallet.qrImage}
                      alt={`${wallet.asset} ${wallet.network} QR`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <span className="text-[10px] font-bold text-[#64748B]">Auto QR</span>
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#F0B90B]/20 border border-[#F0B90B]/45 text-[#F0B90B] text-[10.5px] font-extrabold">
                      {wallet.asset}
                    </span>
                    <span className="px-2 py-[2px] rounded-[4px] bg-[#252B3E] border border-[#363F5B] text-white text-[10.5px] font-extrabold">
                      {wallet.network}
                    </span>
                    <span className="text-[12px] font-bold text-[#DCE1EE] truncate">
                      {wallet.networkLabel}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center gap-1.5">
                    <code className="text-[11.5px] font-mono-num break-all leading-snug text-white">
                      <span className="text-[#F0B90B] font-bold">{prefix}</span>
                      <span>{middle}</span>
                      {suffix && <span className="text-[#F0B90B] font-bold">{suffix}</span>}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy(wallet.walletId, wallet.address)}
                      className="p-1.5 rounded-[5px] bg-[#252B3E] hover:bg-[#313954] text-[#9BA3BC] hover:text-white shrink-0 cursor-pointer"
                      title="Copy address"
                    >
                      {copiedId === wallet.walletId ? (
                        <Check className="w-3.5 h-3.5 text-[#2CE07F]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[#8E96B0]">
                    {wallet.minDepositText && <span>{wallet.minDepositText}</span>}
                    {wallet.contractEnding && (
                      <span>
                        Contract: <strong className="text-[#DCE1EE]">{wallet.contractEnding}</strong>
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {wallet.note && (
                <div className="rounded-[6px] bg-[#121622] border border-[#2C3348] px-3 py-1.5 text-[11px] text-[#AEB6CC] leading-snug">
                  {wallet.note}
                </div>
              )}

              {isSuperAdmin && (
                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#262C3F]">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleToggleEnabled(wallet)}
                    className={`h-[28px] px-2.5 rounded-[5px] border text-[10.5px] font-extrabold cursor-pointer transition-colors disabled:opacity-50 ${
                      wallet.enabled
                        ? 'bg-[#0FAF59]/18 border-[#0FAF59]/50 text-[#2CE07F]'
                        : 'bg-[#252B3E] border-[#363F5B] text-[#9BA3BC]'
                    }`}
                  >
                    {wallet.enabled ? 'ACTIVE • ON' : 'PAUSED • OFF'}
                  </button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => openEditForm(wallet)}
                      className="h-[28px] px-2.5 rounded-[5px] bg-[#14253B] hover:bg-[#1B3352] border border-[#0095FF]/50 text-[#4DB8FF] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === wallet.walletId ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(wallet)}
                          className="h-[28px] px-2 rounded-[5px] bg-[#DE4A3F] text-white text-[10.5px] font-extrabold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-[28px] px-2 rounded-[5px] bg-[#252B3E] text-[#DCE1EE] text-[10.5px] font-bold cursor-pointer"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(wallet.walletId)}
                        className="w-[28px] h-[28px] rounded-[5px] bg-[#2D181B] hover:bg-[#EC5543]/25 border border-[#EC5543]/45 text-[#FF8C82] flex items-center justify-center cursor-pointer"
                        title="Delete wallet"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Large QR Zoom Modal */}
      {previewQr && (
        <div
          className="fixed inset-0 z-[150] bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewQr(null)}
        >
          <div
            className="rounded-[12px] bg-[#1B2030] border border-[#2D344A] p-5 max-w-[340px] w-full flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-[13px] font-extrabold text-white truncate">
                {previewQr.title}
              </span>
              <button
                type="button"
                onClick={() => setPreviewQr(null)}
                className="w-7 h-7 rounded-[6px] bg-[#252B3E] text-[#DCE1EE] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="w-[240px] h-[240px] bg-white rounded-[10px] p-3 flex items-center justify-center">
              <img
                src={previewQr.src}
                alt={previewQr.title}
                className="w-full h-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
