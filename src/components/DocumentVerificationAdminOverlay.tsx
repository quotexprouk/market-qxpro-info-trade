import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Cloud,
  FileCheck2,
  FileX2,
  Loader2,
  Search,
  UserCheck,
  X,
  ZoomIn,
} from 'lucide-react';
import {
  CloudIdentityVerification,
  IdentityDocumentType,
  IdentityRejectedSide,
} from '../firebase';
import { VerifiedShieldBadge, isServerVerifiedIdentity } from './VerifiedShieldBadge';

export type DocVerificationAdminTab = 'pending' | 'approved' | 'rejected';

const DOC_TYPE_LABELS: Record<IdentityDocumentType, string> = {
  identity_card: 'Identity Card',
  national_id: 'National ID card',
  passport: 'Passport',
  residence_permit: 'Residence permit',
  driving_license: 'Driving license',
};

export const DEFAULT_REJECTION_REASON =
  'The details on your document are not readable. Upload a clearer photo or a different document. Make sure all corners of the document are visible.';

const PRESET_REJECTION_REASONS = [
  DEFAULT_REJECTION_REASON,
  'Your document appears to be expired. Please upload a valid, unexpired document.',
  'Part of your document is cut off or covered by glare. Upload a full, well-lit image.',
  'The front and back sides do not match the selected document type. Please resubmit.',
  'Personal details on the document do not match your account profile information.',
];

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

interface DocumentVerificationAdminOverlayProps {
  open: boolean;
  initialTab: DocVerificationAdminTab;
  records: CloudIdentityVerification[];
  isCloudAdminConnected: boolean;
  onClose: () => void;
  onConnectCloudAdmin?: () => Promise<boolean>;
  onReview: (
    request: CloudIdentityVerification,
    decision: 'approved' | 'rejected',
    options?: {
      rejectionReason?: string;
      rejectedSides?: IdentityRejectedSide[];
    }
  ) => Promise<{ ok: boolean; message: string }>;
}

export const DocumentVerificationAdminOverlay: React.FC<DocumentVerificationAdminOverlayProps> = ({
  open,
  initialTab,
  records,
  isCloudAdminConnected,
  onClose,
  onConnectCloudAdmin,
  onReview,
}) => {
  const [activeTab, setActiveTab] = useState<DocVerificationAdminTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [connectingCloud, setConnectingCloud] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [lightboxImage, setLightboxImage] = useState<{ title: string; url: string } | null>(null);

  // Reject composer modal state
  const [rejectTarget, setRejectTarget] = useState<CloudIdentityVerification | null>(null);
  const [rejectReason, setRejectReason] = useState(DEFAULT_REJECTION_REASON);
  const [rejectSides, setRejectSides] = useState<IdentityRejectedSide[]>([]);
  const [rejectSubmitting, setRejectSubmitting] = useState(false);

  // Inline approval confirmation state (avoid window.confirm in iframe)
  const [approveConfirmTarget, setApproveConfirmTarget] = useState<CloudIdentityVerification | null>(
    null
  );

  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setSearchQuery('');
      setFeedback(null);
      setRejectTarget(null);
      setApproveConfirmTarget(null);
      setLightboxImage(null);
    }
  }, [open, initialTab]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    for (const r of records) {
      if (r.verificationStatus === 'approved') approved += 1;
      else if (r.verificationStatus === 'rejected') rejected += 1;
      else pending += 1;
    }
    return { pending, approved, rejected };
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (rec.verificationStatus !== activeTab) return false;
      if (!q) return true;
      return (
        rec.userEmail.toLowerCase().includes(q) ||
        rec.fullName.toLowerCase().includes(q) ||
        rec.accountUid.toLowerCase().includes(q) ||
        rec.country.toLowerCase().includes(q)
      );
    });
  }, [records, activeTab, searchQuery]);

  const handleOpenReject = (rec: CloudIdentityVerification) => {
    setApproveConfirmTarget(null);
    setRejectTarget(rec);
    setRejectReason(DEFAULT_REJECTION_REASON);
    setRejectSides(rec.documentType === 'passport' ? ['passport'] : ['front', 'back']);
  };

  const toggleRejectSide = (side: IdentityRejectedSide) => {
    setRejectSides((prev) =>
      prev.includes(side) ? prev.filter((s) => s !== side) : [...prev, side]
    );
  };

  const handleConfirmApprove = async (rec: CloudIdentityVerification) => {
    if (!isCloudAdminConnected || busyUid) return;
    setBusyUid(rec.ownerUid);
    setFeedback(null);
    try {
      const res = await onReview(rec, 'approved');
      setFeedback(res);
      setApproveConfirmTarget(null);
    } finally {
      setBusyUid(null);
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget || !isCloudAdminConnected || rejectSubmitting) return;
    const trimmed = rejectReason.trim() || DEFAULT_REJECTION_REASON;
    const finalSides: IdentityRejectedSide[] =
      rejectSides.length > 0
        ? rejectSides
        : rejectTarget.documentType === 'passport'
        ? ['passport']
        : ['front', 'back'];

    setRejectSubmitting(true);
    setBusyUid(rejectTarget.ownerUid);
    setFeedback(null);
    try {
      const res = await onReview(rejectTarget, 'rejected', {
        rejectionReason: trimmed,
        rejectedSides: finalSides,
      });
      setFeedback(res);
      if (res.ok) {
        setRejectTarget(null);
      }
    } finally {
      setRejectSubmitting(false);
      setBusyUid(null);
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

  const tabItems: Array<{
    id: DocVerificationAdminTab;
    label: string;
    count: number;
    icon: React.ReactNode;
    activeClass: string;
  }> = [
    {
      id: 'pending',
      label: 'Pending Verification',
      count: counts.pending,
      icon: <Clock className="w-3.5 h-3.5 shrink-0" />,
      activeClass: 'bg-[#2A2112] border-[#F5A623]/75 text-[#FFC470]',
    },
    {
      id: 'approved',
      label: 'All Verified User',
      count: counts.approved,
      icon: <UserCheck className="w-3.5 h-3.5 shrink-0" />,
      activeClass: 'bg-[#132920] border-[#0FAF59]/75 text-[#2CE07F]',
    },
    {
      id: 'rejected',
      label: 'All Reject verification',
      count: counts.rejected,
      icon: <FileX2 className="w-3.5 h-3.5 shrink-0" />,
      activeClass: 'bg-[#2D181B] border-[#EC5543]/75 text-[#FF8C82]',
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
          className="keep-light-text fixed inset-0 z-[114] bg-[#151824] flex flex-col overflow-hidden"
        >
          {/* Header */}
          <header className="shrink-0 bg-[#1B2030] border-b border-[#2D344A] px-4 sm:px-6 py-3.5">
            <div className="max-w-[1260px] mx-auto flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[38px] h-[38px] rounded-[8px] bg-[#14253B] border border-[#0095FF]/60 flex items-center justify-center shrink-0">
                  <FileCheck2 className="w-4 h-4 text-[#4DB8FF]" />
                </div>
                <div className="min-w-0">
                  <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white truncate">
                    Document Verification Control
                  </h2>
                  <p className="text-[11px] sm:text-[11.5px] text-[#8E96B0] truncate">
                    Manual identity review — approve or reject submitted documents with live user sync.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Document Verification"
                className="w-[36px] h-[36px] rounded-[7px] bg-[#262C3F] hover:bg-[#333B54] text-[#D2D8E8] hover:text-white flex items-center justify-center cursor-pointer transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Sub-tabs + Search bar */}
          <div className="shrink-0 bg-[#181C29] border-b border-[#2A3147] px-4 sm:px-6 py-3">
            <div className="max-w-[1260px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 lg:pb-0">
                {tabItems.map((item) => {
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setFeedback(null);
                      }}
                      className={`h-[36px] px-3 rounded-[7px] border text-[12px] font-bold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer transition-all shrink-0 ${
                        isActive
                          ? item.activeClass
                          : 'bg-[#212636] border-[#2E354B] text-[#9EA7C2] hover:text-white hover:border-[#434D6B]'
                      }`}
                    >
                      {item.icon}
                      <span>{item.label}</span>
                      <span
                        className={`px-1.5 py-[1px] rounded-[4px] text-[10.5px] font-extrabold font-mono-num ${
                          isActive ? 'bg-black/25 text-white' : 'bg-[#171B28] text-[#8E96B0]'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-[290px] shrink-0">
                <Search className="w-3.5 h-3.5 text-[#7E87A3] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search email, name, or ID..."
                  className="w-full h-[36px] pl-9 pr-8 rounded-[7px] bg-[#121622] border border-[#2F3750] focus:border-[#0095FF] text-[12.5px] text-white placeholder-[#6D7692] focus:outline-none"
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

          {/* Scrollable body */}
          <div className="flex-1 overflow-y-auto dark-scroll px-4 sm:px-6 py-5">
            <div className="max-w-[1260px] mx-auto flex flex-col gap-4">
              {!isCloudAdminConnected && (
                <div className="rounded-[9px] bg-[#241E14] border border-[#F5A623]/45 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-[12.5px] text-[#FFE0A6]">
                    <AlertCircle className="w-4 h-4 text-[#F5A623] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-white">Cloud Admin sign-in required.</strong> Connect your
                      authorized Google Admin account to view submissions and approve or reject users.
                    </div>
                  </div>
                  {onConnectCloudAdmin && (
                    <button
                      type="button"
                      disabled={connectingCloud}
                      onClick={() => void handleConnect()}
                      className="h-[36px] px-4 rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] disabled:opacity-60 text-white text-[12px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <Cloud className="w-3.5 h-3.5" />
                      <span>{connectingCloud ? 'Connecting...' : 'Connect Google Admin'}</span>
                    </button>
                  )}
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

              {filteredRecords.length === 0 ? (
                <div className="rounded-[10px] bg-[#1F2434] border border-[#2E364D] py-16 px-4 text-center">
                  <div className="w-12 h-12 rounded-full bg-[#293044] text-[#8E96B0] flex items-center justify-center mx-auto mb-3">
                    {activeTab === 'pending' ? (
                      <Clock className="w-5 h-5" />
                    ) : activeTab === 'approved' ? (
                      <UserCheck className="w-5 h-5" />
                    ) : (
                      <FileX2 className="w-5 h-5" />
                    )}
                  </div>
                  <div className="text-[14.5px] font-bold text-white">
                    {activeTab === 'pending'
                      ? 'No pending verification requests'
                      : activeTab === 'approved'
                      ? 'No verified users yet'
                      : 'No rejected submissions'}
                  </div>
                  <p className="text-[12px] text-[#8E96B0] mt-1">
                    {searchQuery
                      ? 'Try clearing your search filter.'
                      : 'New user submissions will appear here automatically in real time.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4">
                  {filteredRecords.map((rec) => {
                    const isBusy = busyUid === rec.ownerUid;
                    const isPassport = rec.documentType === 'passport';
                    const statusBadgeClass =
                      rec.verificationStatus === 'approved'
                        ? 'bg-[#132920] border-[#0FAF59]/60 text-[#2CE07F]'
                        : rec.verificationStatus === 'rejected'
                        ? 'bg-[#2D181B] border-[#EC5543]/60 text-[#FF8C82]'
                        : 'bg-[#2A2112] border-[#F5A623]/60 text-[#FFC470]';
                    const statusLabel =
                      rec.verificationStatus === 'approved'
                        ? 'Approved / Verified'
                        : rec.verificationStatus === 'rejected'
                        ? 'Rejected'
                        : 'Pending Review';

                    return (
                      <div
                        key={rec.ownerUid}
                        className="rounded-[10px] bg-[#1F2434] border border-[#2F374F] overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
                      >
                        {/* Top metadata bar */}
                        <div className="px-4 sm:px-5 py-3.5 bg-[#242A3D] border-b border-[#313A53] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex flex-wrap items-center gap-2 min-w-0">
                            {isServerVerifiedIdentity(rec) ? (
                              <span className="inline-flex items-center px-2 py-[3px] rounded-[4px] bg-[#132920] border border-[#0FAF59]/55">
                                <VerifiedShieldBadge size="sm" />
                              </span>
                            ) : (
                              <span
                                className={`px-2 py-[2px] rounded-[4px] border text-[10.5px] font-extrabold uppercase ${statusBadgeClass}`}
                              >
                                {statusLabel}
                              </span>
                            )}
                            <span className="text-[14px] font-extrabold text-white truncate">
                              {rec.fullName || 'Unnamed User'}
                            </span>
                            <span className="px-1.5 py-[2px] rounded-[4px] bg-[#171B28] border border-[#343E59] text-[#BFC8DF] text-[10.5px] font-bold">
                              Attempt #{rec.attemptNumber}
                            </span>
                          </div>
                          <div className="text-[11.5px] text-[#9EA7C2] shrink-0">
                            Submitted: <strong className="text-white">{formatDateTime(rec.submittedAtMs)}</strong>
                          </div>
                        </div>

                        {/* Content */}
                        <div className="p-4 sm:p-5 grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-5">
                          {/* User Info */}
                          <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-[12px] content-start">
                            <div className="col-span-2 sm:col-span-1">
                              <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                Email
                              </div>
                              <div className="text-white font-semibold mt-0.5 break-all">
                                {rec.userEmail}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                Account ID
                              </div>
                              <div className="text-white font-mono-num font-bold mt-0.5">
                                #{rec.accountUid}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                Document Type
                              </div>
                              <div className="text-[#69BFFF] font-bold mt-0.5">
                                {DOC_TYPE_LABELS[rec.documentType] ?? rec.documentType}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                Date of Birth
                              </div>
                              <div className="text-white font-mono-num mt-0.5">
                                {rec.dob || '—'}
                              </div>
                            </div>
                            <div>
                              <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                Country
                              </div>
                              <div className="text-white mt-0.5">{rec.country || '—'}</div>
                            </div>
                            <div>
                              <div className="text-[10.5px] uppercase tracking-[0.04em] text-[#7E87A3] font-bold">
                                Address
                              </div>
                              <div className="text-white mt-0.5 break-words">
                                {rec.address || '—'}
                              </div>
                            </div>

                            {rec.reviewedAtMs > 0 && (
                              <div className="col-span-2 pt-2 border-t border-dashed border-[#323A54] text-[11.5px] text-[#9EA7C2]">
                                Last reviewed by{' '}
                                <strong className="text-white">
                                  {rec.reviewedByEmail || 'Admin'}
                                </strong>{' '}
                                on {formatDateTime(rec.reviewedAtMs)}
                              </div>
                            )}

                            {rec.verificationStatus === 'rejected' && rec.rejectionReason && (
                              <div className="col-span-2 rounded-[6px] bg-[#362228] border border-[#613840] p-3 text-[12px] text-[#FFD1CC]">
                                <div className="font-extrabold text-[#FF8C82] text-[11px] uppercase mb-1">
                                  Rejection Reason{' '}
                                  {rec.rejectedSides.length > 0 &&
                                    `(${rec.rejectedSides.join(', ')})`}
                                </div>
                                <p className="leading-relaxed">{rec.rejectionReason}</p>
                              </div>
                            )}
                          </div>

                          {/* Uploaded Document Thumbnails */}
                          <div className="flex flex-col gap-3">
                            <div
                              className={`grid gap-3 ${
                                isPassport || !rec.backImageData
                                  ? 'grid-cols-1'
                                  : 'grid-cols-1 sm:grid-cols-2'
                              }`}
                            >
                              {/* Front / Passport */}
                              <div className="rounded-[8px] bg-[#151925] border border-[#2F3750] overflow-hidden flex flex-col">
                                <div className="px-3 py-1.5 bg-[#1C2131] border-b border-[#2F3750] flex items-center justify-between text-[11px] font-bold text-[#C8D0E5]">
                                  <span>{isPassport ? 'Passport photo page' : 'Front side'}</span>
                                  {rec.rejectedSides.includes(isPassport ? 'passport' : 'front') && (
                                    <span className="text-[10px] text-[#FF8C82] uppercase">
                                      Flagged
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() =>
                                    rec.frontImageData &&
                                    setLightboxImage({
                                      title: `${rec.fullName} — ${
                                        isPassport ? 'Passport photo page' : 'Front side'
                                      }`,
                                      url: rec.frontImageData,
                                    })
                                  }
                                  className="relative h-[168px] w-full flex items-center justify-center group cursor-zoom-in overflow-hidden bg-[#0F121B]"
                                >
                                  {rec.frontImageData ? (
                                    <>
                                      <img
                                        src={rec.frontImageData}
                                        alt={isPassport ? 'Passport photo page' : 'Front side'}
                                        className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                                      />
                                      <span className="absolute bottom-2 right-2 px-2 py-1 rounded-[5px] bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                        <ZoomIn className="w-3 h-3" /> Zoom
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-[12px] text-[#6D7692]">No image</span>
                                  )}
                                </button>
                              </div>

                              {/* Back side */}
                              {!isPassport && rec.backImageData && (
                                <div className="rounded-[8px] bg-[#151925] border border-[#2F3750] overflow-hidden flex flex-col">
                                  <div className="px-3 py-1.5 bg-[#1C2131] border-b border-[#2F3750] flex items-center justify-between text-[11px] font-bold text-[#C8D0E5]">
                                    <span>Back side</span>
                                    {rec.rejectedSides.includes('back') && (
                                      <span className="text-[10px] text-[#FF8C82] uppercase">
                                        Flagged
                                      </span>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        title: `${rec.fullName} — Back side`,
                                        url: rec.backImageData,
                                      })
                                    }
                                    className="relative h-[168px] w-full flex items-center justify-center group cursor-zoom-in overflow-hidden bg-[#0F121B]"
                                  >
                                    <img
                                      src={rec.backImageData}
                                      alt="Back side"
                                      className="w-full h-full object-contain group-hover:scale-[1.03] transition-transform"
                                    />
                                    <span className="absolute bottom-2 right-2 px-2 py-1 rounded-[5px] bg-black/70 text-white text-[10px] font-bold inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                      <ZoomIn className="w-3 h-3" /> Zoom
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {/* Action Controls (Cloud Admin only) */}
                            {isCloudAdminConnected && rec.verificationStatus === 'pending' && (
                              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleOpenReject(rec)}
                                  className="h-[38px] px-4 rounded-[6px] bg-[#EC5543]/20 hover:bg-[#EC5543] border border-[#EC5543]/65 text-[#FF9D94] hover:text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                                >
                                  <FileX2 className="w-3.5 h-3.5" />
                                  <span>Reject</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => {
                                    setRejectTarget(null);
                                    setApproveConfirmTarget(rec);
                                  }}
                                  className="h-[38px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#14C466] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                                >
                                  {isBusy ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <Check className="w-3.5 h-3.5 stroke-[2.8]" />
                                  )}
                                  <span>Approve &amp; Verify</span>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Inline Approve Confirmation Modal */}
          {approveConfirmTarget && (
            <div
              className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
              onClick={() => !busyUid && setApproveConfirmTarget(null)}
            >
              <div
                className="w-full max-w-[440px] rounded-[10px] bg-[#24293B] border border-[#363F5C] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.7)]"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="w-11 h-11 rounded-full bg-[#132920] border border-[#0FAF59]/60 text-[#2CE07F] flex items-center justify-center mb-3.5">
                  <UserCheck className="w-5 h-5" />
                </div>
                <h3 className="text-[17px] font-extrabold text-white">
                  Approve identity verification?
                </h3>
                <p className="mt-2 text-[13px] text-[#BFC8DF] leading-relaxed">
                  You are permanently marking{' '}
                  <strong className="text-white">{approveConfirmTarget.userEmail}</strong> (ID #
                  {approveConfirmTarget.accountUid}) as{' '}
                  <strong className="text-[#2CE07F]">Verified</strong>. Their account will update
                  immediately in real time.
                </p>
                <div className="mt-5 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={Boolean(busyUid)}
                    onClick={() => setApproveConfirmTarget(null)}
                    className="h-[38px] px-4 rounded-[6px] bg-[#363E55] hover:bg-[#434D69] text-white text-[12.5px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(busyUid)}
                    onClick={() => void handleConfirmApprove(approveConfirmTarget)}
                    className="h-[38px] px-5 rounded-[6px] bg-[#0FAF59] hover:bg-[#14C466] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {busyUid === approveConfirmTarget.ownerUid && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    )}
                    <span>Confirm Approval</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Rejection Reason Composer Modal */}
          {rejectTarget && (
            <div
              className="fixed inset-0 z-[130] bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
              onClick={() => !rejectSubmitting && setRejectTarget(null)}
            >
              <form
                onSubmit={(e) => void handleConfirmReject(e)}
                className="w-full max-w-[520px] rounded-[10px] bg-[#24293B] border border-[#3B4460] p-6 shadow-[0_24px_60px_rgba(0,0,0,0.72)] flex flex-col gap-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-[17px] font-extrabold text-white">
                      Reject Verification Request
                    </h3>
                    <p className="text-[12px] text-[#9EA7C2] mt-0.5">
                      {rejectTarget.userEmail} • ID #{rejectTarget.accountUid} • Attempt #
                      {rejectTarget.attemptNumber}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={rejectSubmitting}
                    onClick={() => setRejectTarget(null)}
                    className="w-8 h-8 rounded-[6px] bg-[#31384E] hover:bg-[#3F4863] text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Which side(s) failed */}
                <div>
                  <div className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#AEB7CF] mb-2">
                    Which document side(s) need resubmission?
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(rejectTarget.documentType === 'passport'
                      ? (['passport'] as IdentityRejectedSide[])
                      : (['front', 'back'] as IdentityRejectedSide[])
                    ).map((side) => {
                      const active = rejectSides.includes(side);
                      const label =
                        side === 'passport'
                          ? 'Passport photo page'
                          : side === 'front'
                          ? 'Front side'
                          : 'Back side';
                      return (
                        <button
                          key={side}
                          type="button"
                          onClick={() => toggleRejectSide(side)}
                          className={`h-[34px] px-3 rounded-[6px] border text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#3D1E24] border-[#EC5543] text-[#FF9D94]'
                              : 'bg-[#1A1F2E] border-[#343E59] text-[#AEB7CF] hover:text-white'
                          }`}
                        >
                          <span
                            className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center ${
                              active ? 'bg-[#EC5543] border-[#EC5543]' : 'border-[#616C8A]'
                            }`}
                          >
                            {active && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                          </span>
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Preset quick reasons */}
                <div>
                  <div className="text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#AEB7CF] mb-2">
                    Quick reason presets
                  </div>
                  <div className="flex flex-col gap-1.5 max-h-[120px] overflow-y-auto dark-scroll pr-1">
                    {PRESET_REJECTION_REASONS.map((preset, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setRejectReason(preset)}
                        className={`px-3 py-2 rounded-[6px] border text-left text-[11.5px] leading-snug cursor-pointer transition-colors ${
                          rejectReason === preset
                            ? 'bg-[#18273F] border-[#0095FF]/70 text-white'
                            : 'bg-[#1A1F2E] border-[#2E364D] text-[#AEB7CF] hover:text-white hover:border-[#434D6B]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Custom rejection reason textarea */}
                <div>
                  <label
                    htmlFor="iv-admin-reject-reason"
                    className="block text-[11.5px] font-bold uppercase tracking-[0.04em] text-[#AEB7CF] mb-1.5"
                  >
                    Message shown to user
                  </label>
                  <textarea
                    id="iv-admin-reject-reason"
                    rows={3}
                    maxLength={1000}
                    required
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="Explain why the document was rejected..."
                    className="w-full rounded-[7px] bg-[#141824] border border-[#343E59] focus:border-[#EC5543] p-3 text-[12.5px] text-white placeholder-[#6D7692] focus:outline-none resize-none"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={rejectSubmitting}
                    onClick={() => setRejectTarget(null)}
                    className="h-[38px] px-4 rounded-[6px] bg-[#363E55] hover:bg-[#434D69] text-white text-[12.5px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={rejectSubmitting}
                    className="h-[38px] px-5 rounded-[6px] bg-[#EC5543] hover:bg-[#F56452] text-white text-[12.5px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {rejectSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Confirm Rejection</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Full-screen image zoom lightbox */}
          {lightboxImage && (
            <div
              className="fixed inset-0 z-[140] bg-black/90 backdrop-blur-[3px] flex flex-col p-4 sm:p-6"
              onClick={() => setLightboxImage(null)}
            >
              <div
                className="flex items-center justify-between gap-3 pb-3 max-w-[1100px] w-full mx-auto"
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
                  className="max-h-full max-w-full rounded-[8px] object-contain shadow-[0_20px_60px_rgba(0,0,0,0.8)]"
                />
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
