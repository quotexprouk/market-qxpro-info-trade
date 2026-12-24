import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Archive,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Cloud,
  Copy,
  FileSearch,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CloudIdentityVerification,
  CloudVerifiedDocumentVault,
  IdentityDocumentType,
  VaultCaseStatus,
} from '../firebase';
import { VerifiedShieldBadge } from './VerifiedShieldBadge';

const DOC_TYPE_LABELS: Record<IdentityDocumentType, string> = {
  identity_card: 'Identity Card',
  national_id: 'National ID card',
  passport: 'Passport',
  residence_permit: 'Residence permit',
  driving_license: 'Driving license',
};

const CASE_STATUS_META: Record<
  VaultCaseStatus,
  { label: string; badgeClass: string; chipActive: string }
> = {
  archived: {
    label: 'Archived',
    badgeClass: 'bg-[#211836] border-[#A36BFF]/55 text-[#D8B8FF]',
    chipActive: 'bg-[#211836] border-[#A36BFF]/75 text-[#D8B8FF]',
  },
  reviewing: {
    label: 'Reviewing',
    badgeClass: 'bg-[#2A2112] border-[#F5A623]/60 text-[#FFC470]',
    chipActive: 'bg-[#2A2112] border-[#F5A623]/75 text-[#FFC470]',
  },
  resolved: {
    label: 'Resolved',
    badgeClass: 'bg-[#132920] border-[#0FAF59]/60 text-[#2CE07F]',
    chipActive: 'bg-[#132920] border-[#0FAF59]/75 text-[#2CE07F]',
  },
};

function formatDateTime(ms: number): string {
  if (!ms || ms <= 0) return '—';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

interface ServiceAccessVaultOverlayProps {
  open: boolean;
  vaultRecords: CloudVerifiedDocumentVault[];
  approvedIdentityRecords: CloudIdentityVerification[];
  isSuperAdmin: boolean;
  isCloudAdminConnected: boolean;
  cloudAuthEmail: string | null;
  onClose: () => void;
  onConnectCloudAdmin?: () => Promise<boolean>;
  onUpdateVaultNote: (input: {
    targetOwnerUid: string;
    caseStatus: VaultCaseStatus;
    adminNotes: string;
  }) => Promise<{ ok: boolean; message: string }>;
  onArchiveExistingApproved: (
    records: CloudIdentityVerification[]
  ) => Promise<{ ok: boolean; message: string }>;
}

export const ServiceAccessVaultOverlay: React.FC<ServiceAccessVaultOverlayProps> = ({
  open,
  vaultRecords,
  approvedIdentityRecords,
  isSuperAdmin,
  isCloudAdminConnected,
  cloudAuthEmail,
  onClose,
  onConnectCloudAdmin,
  onUpdateVaultNote,
  onArchiveExistingApproved,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [caseFilter, setCaseFilter] = useState<'all' | VaultCaseStatus>('all');
  const [connectingCloud, setConnectingCloud] = useState(false);
  const [syncingMissing, setSyncingMissing] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ title: string; url: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Per-card note editor state
  const [expandedNoteUid, setExpandedNoteUid] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<VaultCaseStatus>('archived');
  const [draftNotes, setDraftNotes] = useState('');
  const [savingUid, setSavingUid] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setSearchQuery('');
      setCaseFilter('all');
      setFeedback(null);
      setLightboxImage(null);
      setExpandedNoteUid(null);
    }
  }, [open]);

  const missingApprovedRecords = useMemo(() => {
    const vaultedIds = new Set(vaultRecords.map((v) => v.ownerUid));
    return approvedIdentityRecords.filter(
      (r) => r.verificationStatus === 'approved' && r.frontImageData && !vaultedIds.has(r.ownerUid)
    );
  }, [vaultRecords, approvedIdentityRecords]);

  const counts = useMemo(() => {
    let archived = 0;
    let reviewing = 0;
    let resolved = 0;
    for (const r of vaultRecords) {
      if (r.caseStatus === 'reviewing') reviewing += 1;
      else if (r.caseStatus === 'resolved') resolved += 1;
      else archived += 1;
    }
    return { all: vaultRecords.length, archived, reviewing, resolved };
  }, [vaultRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return vaultRecords.filter((rec) => {
      if (caseFilter !== 'all' && rec.caseStatus !== caseFilter) return false;
      if (!q) return true;
      return (
        rec.userEmail.toLowerCase().includes(q) ||
        rec.fullName.toLowerCase().includes(q) ||
        rec.accountUid.toLowerCase().includes(q) ||
        rec.ownerUid.toLowerCase().includes(q) ||
        rec.country.toLowerCase().includes(q) ||
        (DOC_TYPE_LABELS[rec.documentType] ?? rec.documentType).toLowerCase().includes(q) ||
        rec.adminNotes.toLowerCase().includes(q)
      );
    });
  }, [vaultRecords, caseFilter, searchQuery]);

  const handleCopy = (key: string, value: string) => {
    if (!value) return;
    try {
      void navigator.clipboard?.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard failure in restricted iframes
    }
  };

  const handleConnect = async () => {
    if (!onConnectCloudAdmin || connectingCloud) return;
    setConnectingCloud(true);
    try {
      await onConnectCloudAdmin();
    } finally {
      setConnectingCloud(false);
    }
  };

  const handleSyncMissing = async () => {
    if (!isCloudAdminConnected || syncingMissing || missingApprovedRecords.length === 0) return;
    setSyncingMissing(true);
    setFeedback(null);
    try {
      const res = await onArchiveExistingApproved(missingApprovedRecords);
      setFeedback(res);
    } finally {
      setSyncingMissing(false);
    }
  };

  const openNoteEditor = (rec: CloudVerifiedDocumentVault) => {
    if (expandedNoteUid === rec.ownerUid) {
      setExpandedNoteUid(null);
      return;
    }
    setExpandedNoteUid(rec.ownerUid);
    setDraftStatus(rec.caseStatus);
    setDraftNotes(rec.adminNotes || '');
  };

  const handleSaveNote = async (rec: CloudVerifiedDocumentVault) => {
    if (!isCloudAdminConnected || savingUid) return;
    setSavingUid(rec.ownerUid);
    setFeedback(null);
    try {
      const res = await onUpdateVaultNote({
        targetOwnerUid: rec.ownerUid,
        caseStatus: draftStatus,
        adminNotes: draftNotes,
      });
      setFeedback(res);
      if (res.ok) {
        setExpandedNoteUid(null);
      }
    } finally {
      setSavingUid(null);
    }
  };

  const filterChips: Array<{
    id: 'all' | VaultCaseStatus;
    label: string;
    count: number;
    activeClass: string;
  }> = [
    {
      id: 'all',
      label: 'All Saved',
      count: counts.all,
      activeClass: 'bg-[#1D253B] border-[#4DB8FF]/70 text-[#86CEFF]',
    },
    {
      id: 'archived',
      label: 'Archived',
      count: counts.archived,
      activeClass: CASE_STATUS_META.archived.chipActive,
    },
    {
      id: 'reviewing',
      label: 'Reviewing',
      count: counts.reviewing,
      activeClass: CASE_STATUS_META.reviewing.chipActive,
    },
    {
      id: 'resolved',
      label: 'Resolved',
      count: counts.resolved,
      activeClass: CASE_STATUS_META.resolved.chipActive,
    },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 10 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          className="keep-light-text fixed inset-0 z-[115] bg-[#151824] flex flex-col overflow-hidden"
        >
          {/* Dedicated Header */}
          <header className="shrink-0 bg-[#1B1D2E] border-b border-[#342E4F] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1260px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[40px] h-[40px] rounded-[9px] bg-[#24193D] border border-[#A36BFF]/65 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-[#D8B8FF]" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                      Service Access — Verified Document Vault
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-[2px] rounded-[4px] bg-[#24193D] border border-[#A36BFF]/50 text-[#D8B8FF] text-[10px] font-extrabold uppercase tracking-[0.03em]">
                      <Lock className="w-2.5 h-2.5" />
                      Permanent Archive
                    </span>
                  </div>
                  <p className="text-[11px] sm:text-[11.5px] text-[#9EA7C2] truncate mt-0.5">
                    Dedicated storage exclusively for confirmed verified users — match details, inspect saved IDs, and resolve issues anytime.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Service Access Vault"
                className="w-[36px] h-[36px] rounded-[7px] bg-[#272B40] hover:bg-[#343A56] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Filter Bar & Search */}
          <div className="shrink-0 bg-[#181A28] border-b border-[#2D2A44] px-4 sm:px-6 py-3">
            <div className="max-w-[1260px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
                {filterChips.map((chip) => {
                  const active = caseFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setCaseFilter(chip.id)}
                      className={`h-[36px] px-3 rounded-[7px] border text-[12px] font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all shrink-0 ${
                        active
                          ? chip.activeClass
                          : 'bg-[#212436] border-[#2E334B] text-[#9EA7C2] hover:text-white hover:border-[#474D6D]'
                      }`}
                    >
                      <span>{chip.label}</span>
                      <span
                        className={`px-1.5 py-[1px] rounded-[4px] text-[10.5px] font-extrabold font-mono-num ${
                          active ? 'bg-black/25 text-white' : 'bg-[#151824] text-[#8E96B0]'
                        }`}
                      >
                        {chip.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-[340px] shrink-0">
                <Search className="w-3.5 h-3.5 text-[#7E87A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Match by email, name, ID, country, or note..."
                  className="w-full h-[36px] pl-9 pr-8 rounded-[7px] bg-[#121420] border border-[#343050] focus:border-[#A36BFF] text-[12.5px] text-white placeholder-[#6D7692] focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#7E87A3] hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Scrollable Vault Content */}
          <div className="flex-1 overflow-y-auto dark-scroll px-4 sm:px-6 py-5">
            <div className="max-w-[1260px] mx-auto flex flex-col gap-4">
              {/* Session info strip */}
              <div className="rounded-[9px] bg-[#1D1F30] border border-[#342E4F] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0 text-[12px] text-[#BFC8DF]">
                  <ShieldCheck className="w-4 h-4 text-[#D8B8FF] shrink-0" />
                  <span className="truncate">
                    {isCloudAdminConnected
                      ? `Vault unlocked for ${cloudAuthEmail || 'Verified Admin'} (${
                          isSuperAdmin ? 'Super Admin' : 'Sub-Admin'
                        }) • Saved snapshots are permanent and cannot be deleted.`
                      : 'Sign in with an authorized Google Admin account to access the verified document vault.'}
                  </span>
                </div>
                {!isCloudAdminConnected && onConnectCloudAdmin ? (
                  <button
                    type="button"
                    disabled={connectingCloud}
                    onClick={() => void handleConnect()}
                    className="h-[34px] px-3.5 rounded-[6px] bg-[#A36BFF] hover:bg-[#B283FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    <span>{connectingCloud ? 'Connecting...' : 'Connect Google Admin'}</span>
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] bg-[#132920] border border-[#0FAF59]/55 text-[#2CE07F] text-[10.5px] font-extrabold uppercase shrink-0">
                    <Archive className="w-3 h-3" />
                    {vaultRecords.length} Verified Saved
                  </span>
                )}
              </div>

              {/* Optional backfill banner for users verified before vault existed */}
              {isCloudAdminConnected && missingApprovedRecords.length > 0 && (
                <div className="rounded-[9px] bg-[#1B2238] border border-[#4DB8FF]/45 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-[12.5px] text-[#CBE7FF]">
                    <RefreshCw className="w-4 h-4 text-[#4DB8FF] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-white">
                        {missingApprovedRecords.length} previously approved{' '}
                        {missingApprovedRecords.length === 1 ? 'document is' : 'documents are'} not yet archived.
                      </strong>{' '}
                      Sync them into this permanent vault for future review and matching.
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={syncingMissing}
                    onClick={() => void handleSyncMissing()}
                    className="h-[36px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {syncingMissing ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Archive className="w-3.5 h-3.5" />
                    )}
                    <span>{syncingMissing ? 'Syncing...' : 'Sync Approved Docs'}</span>
                  </button>
                </div>
              )}

              {feedback && (
                <div
                  role="status"
                  className={`rounded-[8px] border px-4 py-3 flex items-center justify-between gap-3 text-[12.5px] font-semibold ${
                    feedback.ok
                      ? 'bg-[#10261D] border-[#0FAF59]/55 text-[#5EF0A0]'
                      : 'bg-[#2C171B] border-[#EC5543]/55 text-[#FF9C93]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {feedback.ok ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFeedback(null)}
                    className="text-white/70 hover:text-white cursor-pointer"
                    aria-label="Dismiss notification"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Vault Empty State */}
              {filteredRecords.length === 0 ? (
                <div className="rounded-[10px] bg-[#1F2233] border border-[#302D4B] py-16 px-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#272240] text-[#D8B8FF] flex items-center justify-center mx-auto mb-3">
                    <FileSearch className="w-5 h-5" />
                  </div>
                  <div className="text-[14.5px] font-bold text-white">
                    {vaultRecords.length === 0
                      ? 'No verified documents archived yet'
                      : 'No matching archived records'}
                  </div>
                  <p className="text-[12px] text-[#8E96B0] mt-1 max-w-[460px] mx-auto leading-relaxed">
                    {vaultRecords.length === 0
                      ? 'Only approved/confirmed users are saved here automatically. Pending and rejected submissions are never stored in Service Access.'
                      : 'Try adjusting your search query or case filter.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredRecords.map((rec) => {
                    const isPassport = rec.documentType === 'passport';
                    const caseMeta = CASE_STATUS_META[rec.caseStatus];
                    const isNoteOpen = expandedNoteUid === rec.ownerUid;
                    const isSaving = savingUid === rec.ownerUid;

                    const copyRows: Array<{ id: string; label: string; value: string; mono?: boolean; accent?: string }> = [
                      { id: 'email', label: 'Email', value: rec.userEmail },
                      { id: 'accountUid', label: 'Account ID', value: rec.accountUid, mono: true },
                      { id: 'fullName', label: 'Full Name', value: rec.fullName },
                      { id: 'dob', label: 'Date of Birth', value: rec.dob || '—', mono: true },
                      {
                        id: 'docType',
                        label: 'Document Type',
                        value: DOC_TYPE_LABELS[rec.documentType] ?? rec.documentType,
                        accent: 'text-[#86CEFF] font-bold',
                      },
                      { id: 'country', label: 'Country', value: rec.country || '—' },
                    ];

                    return (
                      <article
                        key={rec.ownerUid}
                        className="rounded-[10px] bg-[#1F2233] border border-[#342F52] overflow-hidden shadow-[0_10px_28px_rgba(0,0,0,0.3)]"
                      >
                        {/* Card Top Bar */}
                        <div className="px-4 sm:px-5 py-3.5 bg-[#25243A] border-b border-[#383257] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            <span className="inline-flex items-center px-2 py-[3px] rounded-[4px] bg-[#132920] border border-[#0FAF59]/55 shrink-0">
                              <VerifiedShieldBadge size="sm" />
                            </span>
                            <span
                              className={`px-2 py-[2px] rounded-[4px] border text-[10.5px] font-extrabold uppercase ${caseMeta.badgeClass}`}
                            >
                              {caseMeta.label}
                            </span>
                            <span className="text-[14px] font-extrabold text-white truncate">
                              {rec.fullName || 'Verified User'}
                            </span>
                            <span className="px-1.5 py-[2px] rounded-[4px] bg-[#171A28] border border-[#383557] text-[#C8D0E5] text-[10.5px] font-bold">
                              Attempt #{rec.attemptNumber}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[#A4ACC7] shrink-0">
                            Saved on{' '}
                            <strong className="text-white">{formatDateTime(rec.approvedAtMs)}</strong>
                          </div>
                        </div>

                        {/* Card Body */}
                        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[1.05fr_1.15fr] gap-5">
                          {/* Matching Details + Copy buttons */}
                          <div className="flex flex-col gap-3.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {copyRows.map((row) => {
                                const cKey = `${rec.ownerUid}_${row.id}`;
                                const copied = copiedKey === cKey;
                                const canCopy = Boolean(row.value && row.value !== '—');
                                return (
                                  <div
                                    key={row.id}
                                    className="rounded-[7px] bg-[#161826] border border-[#2D2A45] px-3 py-2 flex items-start justify-between gap-2 min-w-0"
                                  >
                                    <div className="min-w-0">
                                      <div className="text-[10px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                        {row.label}
                                      </div>
                                      <div
                                        className={`text-[12px] mt-0.5 break-all ${
                                          row.mono ? 'font-mono-num font-bold text-white' : row.accent || 'text-white font-semibold'
                                        }`}
                                      >
                                        {row.value}
                                      </div>
                                    </div>
                                    {canCopy && (
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(cKey, row.value)}
                                        title={`Copy ${row.label}`}
                                        className="p-1 rounded-[4px] text-[#7E87A3] hover:text-white hover:bg-[#292D44] transition-colors cursor-pointer shrink-0"
                                      >
                                        {copied ? (
                                          <ClipboardCheck className="w-3.5 h-3.5 text-[#2CE07F]" />
                                        ) : (
                                          <Copy className="w-3.5 h-3.5" />
                                        )}
                                      </button>
                                    )}
                                  </div>
                                );
                              })}

                              <div className="sm:col-span-2 rounded-[7px] bg-[#161826] border border-[#2D2A45] px-3 py-2 flex items-start justify-between gap-2 min-w-0">
                                <div className="min-w-0">
                                  <div className="text-[10px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                    Address
                                  </div>
                                  <div className="text-[12px] text-white mt-0.5 break-words">
                                    {rec.address || '—'}
                                  </div>
                                </div>
                                {rec.address && (
                                  <button
                                    type="button"
                                    onClick={() => handleCopy(`${rec.ownerUid}_addr`, rec.address)}
                                    title="Copy Address"
                                    className="p-1 rounded-[4px] text-[#7E87A3] hover:text-white hover:bg-[#292D44] transition-colors cursor-pointer shrink-0"
                                  >
                                    {copiedKey === `${rec.ownerUid}_addr` ? (
                                      <ClipboardCheck className="w-3.5 h-3.5 text-[#2CE07F]" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>

                            {/* Approval provenance strip */}
                            <div className="rounded-[7px] bg-[#161826]/70 border border-dashed border-[#383257] px-3 py-2 text-[11.5px] text-[#A4ACC7] flex flex-col gap-1">
                              <div>
                                Confirmed by{' '}
                                <strong className="text-white">{rec.approvedByEmail || 'Admin'}</strong>{' '}
                                • Uploaded {formatDateTime(rec.submittedAtMs)}
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[11px] text-[#7E87A3]">
                                <span className="font-mono-num truncate">UID: {rec.ownerUid}</span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(`${rec.ownerUid}_uid`, rec.ownerUid)}
                                  className="text-[#D8B8FF] hover:text-white font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                                >
                                  {copiedKey === `${rec.ownerUid}_uid` ? (
                                    <>
                                      <Check className="w-3 h-3 text-[#2CE07F]" /> Copied
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" /> Copy UID
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>

                          {/* Saved Document Snapshots + Notes */}
                          <div className="flex flex-col gap-3">
                            <div
                              className={`grid gap-3 ${
                                isPassport || !rec.backImageData
                                  ? 'grid-cols-1'
                                  : 'grid-cols-1 sm:grid-cols-2'
                              }`}
                            >
                              <div className="rounded-[8px] bg-[#141623] border border-[#322E4D] overflow-hidden flex flex-col">
                                <div className="px-3 py-1.5 bg-[#1D1E31] border-b border-[#322E4D] flex items-center justify-between text-[11px] font-bold text-[#C8D0E5]">
                                  <span>{isPassport ? 'Passport photo page' : 'Front side'}</span>
                                  <span className="text-[10px] text-[#2CE07F] font-extrabold uppercase">
                                    Saved
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    rec.frontImageData &&
                                    setLightboxImage({
                                      title: `${rec.fullName} — ${
                                        isPassport ? 'Passport photo page' : 'Front side'
                                      } (Verified Snapshot)`,
                                      url: rec.frontImageData,
                                    })
                                  }
                                  className="relative h-[176px] w-full flex items-center justify-center group cursor-zoom-in overflow-hidden bg-[#0E1019]"
                                >
                                  {rec.frontImageData ? (
                                    <>
                                      <img
                                        src={rec.frontImageData}
                                        alt={isPassport ? 'Passport photo page' : 'Front side'}
                                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                                      />
                                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-[5px] bg-black/75 text-white text-[10px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <ZoomIn className="w-3 h-3" /> Zoom
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[12px] text-[#6D7692]">No image</span>
                                  )}
                                </button>
                              </div>

                              {!isPassport && rec.backImageData && (
                                <div className="rounded-[8px] bg-[#141623] border border-[#322E4D] overflow-hidden flex flex-col">
                                  <div className="px-3 py-1.5 bg-[#1D1E31] border-b border-[#322E4D] flex items-center justify-between text-[11px] font-bold text-[#C8D0E5]">
                                    <span>Back side</span>
                                    <span className="text-[10px] text-[#2CE07F] font-extrabold uppercase">
                                      Saved
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        title: `${rec.fullName} — Back side (Verified Snapshot)`,
                                        url: rec.backImageData,
                                      })
                                    }
                                    className="relative h-[176px] w-full flex items-center justify-center group cursor-zoom-in overflow-hidden bg-[#0E1019]"
                                  >
                                    <img
                                      src={rec.backImageData}
                                      alt="Back side"
                                      className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                                    />
                                    <span className="absolute bottom-2 right-2 px-2 py-1 rounded-[5px] bg-black/75 text-white text-[10px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <ZoomIn className="w-3 h-3" /> Zoom
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Existing note preview + edit button */}
                            <div className="rounded-[8px] bg-[#161826] border border-[#312D4A] p-3 flex flex-col gap-2.5">
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[11px] font-extrabold uppercase tracking-[0.04em] text-[#D8B8FF]">
                                  Review / Problem-Solving Notes
                                </div>
                                {isCloudAdminConnected && (
                                  <button
                                    type="button"
                                    onClick={() => openNoteEditor(rec)}
                                    className="px-2.5 py-1 rounded-[5px] bg-[#282240] hover:bg-[#362D57] border border-[#A36BFF]/45 text-[#E5D1FF] text-[11px] font-bold cursor-pointer transition-colors"
                                  >
                                    {isNoteOpen
                                      ? 'Close Editor'
                                      : rec.adminNotes
                                      ? 'Edit Note'
                                      : 'Add Note / Update Case'}
                                  </button>
                                )}
                              </div>

                              {!isNoteOpen ? (
                                rec.adminNotes ? (
                                  <div className="text-[12px] text-[#E0E5F5] leading-relaxed whitespace-pre-wrap">
                                    {rec.adminNotes}
                                    {rec.noteUpdatedAtMs > 0 && (
                                      <div className="text-[10.5px] text-[#7E87A3] mt-1.5">
                                        Updated by {rec.noteUpdatedByEmail || 'Admin'} •{' '}
                                        {formatDateTime(rec.noteUpdatedAtMs)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div className="text-[11.5px] text-[#7E87A3]">
                                    No troubleshooting notes recorded for this verified user yet.
                                  </div>
                                )
                              ) : (
                                <div className="flex flex-col gap-2.5 pt-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {(['archived', 'reviewing', 'resolved'] as VaultCaseStatus[]).map(
                                      (st) => {
                                        const active = draftStatus === st;
                                        return (
                                          <button
                                            key={st}
                                            type="button"
                                            onClick={() => setDraftStatus(st)}
                                            className={`h-[30px] px-2.5 rounded-[5px] border text-[11px] font-extrabold uppercase cursor-pointer transition-colors ${
                                              active
                                                ? CASE_STATUS_META[st].chipActive
                                                : 'bg-[#1D2033] border-[#323650] text-[#9EA7C2] hover:text-white'
                                            }`}
                                          >
                                            {CASE_STATUS_META[st].label}
                                          </button>
                                        );
                                      }
                                    )}
                                  </div>
                                  <textarea
                                    rows={3}
                                    maxLength={1500}
                                    value={draftNotes}
                                    onChange={(e) => setDraftNotes(e.target.value)}
                                    placeholder="Record verification match checks, account issue details, or resolution summary..."
                                    className="w-full rounded-[6px] bg-[#11131F] border border-[#353052] focus:border-[#A36BFF] p-2.5 text-[12px] text-white placeholder-[#6D7692] focus:outline-none resize-none"
                                  />
                                  <div className="flex items-center justify-end gap-2">
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => setExpandedNoteUid(null)}
                                      className="h-[34px] px-3 rounded-[6px] bg-[#2D3248] hover:bg-[#3A415C] text-white text-[12px] font-bold cursor-pointer disabled:opacity-50"
                                    >
                                      Cancel
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSaving}
                                      onClick={() => void handleSaveNote(rec)}
                                      className="h-[34px] px-4 rounded-[6px] bg-[#A36BFF] hover:bg-[#B283FF] text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                                    >
                                      {isSaving ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Save className="w-3.5 h-3.5" />
                                      )}
                                      <span>Save Note</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Full-screen image zoom lightbox */}
          {lightboxImage && (
            <div
              className="fixed inset-0 z-[140] bg-black/92 backdrop-blur-[3px] flex flex-col p-4 sm:p-6"
              onClick={() => setLightboxImage(null)}
            >
              <div
                className="flex items-center justify-between gap-3 pb-3 max-w-[1120px] w-full mx-auto"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="text-[14px] font-bold text-white truncate">
                  {lightboxImage.title}
                </div>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  className="w-9 h-9 rounded-[7px] bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
                  aria-label="Close image preview"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 flex items-center justify-center min-h-0">
                <img
                  src={lightboxImage.url}
                  alt={lightboxImage.title}
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-full max-w-full rounded-[8px] object-contain shadow-[0_20px_60px_rgba(0,0,0,0.85)]"
                />
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
