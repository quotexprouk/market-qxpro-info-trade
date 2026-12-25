import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  MessageSquareText,
  Paperclip,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  compressSupportAttachment,
  markSupportTicketReadByAdmin,
  sendSupportTicketAdminReply,
  setSupportTicketStatus,
  subscribeAllSupportTickets,
  subscribeSupportTicketMessages,
  SupportTicketMessageRecord,
  SupportTicketRecord,
  SupportTicketStatus,
  SupportTicketSubjectType,
} from '../firebase';

interface MemberSupportOverlayProps {
  open: boolean;
  onClose: () => void;
}

type StatusFilter = 'all' | SupportTicketStatus;
type SubjectFilter = 'all' | SupportTicketSubjectType;

const ADMIN_QUICK_REPLIES = [
  {
    label: 'Checking Deposit',
    text: 'Hello! Thank you for contacting us. Our finance team is checking your deposit transaction right now and will update your balance shortly.',
  },
  {
    label: 'Checking Withdrawal',
    text: 'Hello! We are reviewing your withdrawal request status with the payment provider. We will notify you here as soon as it is confirmed.',
  },
  {
    label: 'Verification Guide',
    text: 'Please upload clear, uncropped color photos of both sides of your ID card or Passport so we can complete your account verification quickly.',
  },
  {
    label: 'Resolved',
    text: 'Your issue has been resolved! Please refresh your app and let us know if you need any further assistance.',
  },
];

function formatTimeShort(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  return sameDay
    ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleDateString([], { day: '2-digit', month: 'short' });
}

function statusBadge(status: SupportTicketStatus): { label: string; cls: string } {
  if (status === 'answered') {
    return {
      label: 'Answered',
      cls: 'bg-[#0FAF59]/18 text-[#2CE07F] border-[#0FAF59]/35',
    };
  }
  if (status === 'closed') {
    return {
      label: 'Closed',
      cls: 'bg-[#3A4052] text-[#9AA2B8] border-[#4B536A]',
    };
  }
  return {
    label: 'Open',
    cls: 'bg-[#F5A623]/18 text-[#FFC470] border-[#F5A623]/40',
  };
}

export const MemberSupportOverlay: React.FC<MemberSupportOverlayProps> = ({ open, onClose }) => {
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportTicketMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [subjectFilter, setSubjectFilter] = useState<SubjectFilter>('all');
  const [search, setSearch] = useState('');

  const [replyDraft, setReplyDraft] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<
    Array<{ name: string; dataUrl: string }>
  >([]);
  const [compressing, setCompressing] = useState(false);
  const [sending, setSending] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    setLoadingTickets(true);
    setErrorMsg(null);
    const unsub = subscribeAllSupportTickets(
      (list) => {
        setTickets(list);
        setLoadingTickets(false);
      },
      () => {
        setLoadingTickets(false);
        setErrorMsg('Unable to load member support tickets. Check admin permissions.');
      }
    );
    return () => unsub();
  }, [open]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.ticketId === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  useEffect(() => {
    if (!open || !selectedTicketId) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    const unsub = subscribeSupportTicketMessages(
      selectedTicketId,
      (list) => {
        setMessages(list);
        setLoadingMessages(false);
      },
      () => setLoadingMessages(false)
    );
    void markSupportTicketReadByAdmin(selectedTicketId);
    return () => unsub();
  }, [open, selectedTicketId]);

  useEffect(() => {
    if (selectedTicketId && messages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [selectedTicketId, messages.length]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (subjectFilter !== 'all' && t.subjectType !== subjectFilter) return false;
      if (!q) return true;
      return (
        t.ticketId.toLowerCase().includes(q) ||
        t.userName.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        t.accountUid.toLowerCase().includes(q) ||
        t.transactionId.toLowerCase().includes(q) ||
        t.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, subjectFilter, search]);

  const totalUnread = useMemo(
    () => tickets.reduce((acc, t) => acc + (t.unreadByAdmin > 0 ? 1 : 0), 0),
    [tickets]
  );

  const handleAttach = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const room = Math.max(0, 3 - replyAttachments.length);
    if (room === 0) return;
    setCompressing(true);
    const next: Array<{ name: string; dataUrl: string }> = [];
    for (let i = 0; i < files.length && next.length < room; i += 1) {
      const res = await compressSupportAttachment(files[i]);
      if (res) next.push(res);
    }
    if (next.length > 0) {
      setReplyAttachments((prev) => [...prev, ...next].slice(0, 3));
    }
    setCompressing(false);
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || (!replyDraft.trim() && replyAttachments.length === 0)) return;
    setSending(true);
    setErrorMsg(null);
    try {
      await sendSupportTicketAdminReply({
        ticketId: selectedTicket.ticketId,
        text: replyDraft.trim(),
        attachments: replyAttachments,
      });
      setReplyDraft('');
      setReplyAttachments([]);
    } catch {
      setErrorMsg('Failed to send reply. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleSetStatus = async (status: SupportTicketStatus) => {
    if (!selectedTicket) return;
    setStatusUpdating(true);
    try {
      await setSupportTicketStatus(selectedTicket.ticketId, status);
    } catch {
      setErrorMsg('Failed to update status.');
    } finally {
      setStatusUpdating(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[105] bg-[#131722] flex flex-col text-white select-none"
        >
          {/* Top Bar */}
          <div className="h-[58px] px-4 sm:px-6 bg-[#1C2130] border-b border-[#2C3348] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-[36px] h-[36px] rounded-[8px] bg-[#182B46] border border-[#0095FF]/45 flex items-center justify-center shrink-0">
                <MessageSquareText className="w-4.5 h-4.5 text-[#3DB1FF]" />
              </div>
              <div className="min-w-0">
                <div className="text-[15px] font-extrabold text-white flex items-center gap-2 truncate">
                  <span>Member Support &amp; Requests</span>
                  {totalUnread > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-[#0095FF] text-white text-[10px] font-extrabold tabular-nums">
                      {totalUnread} unread
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-[#8E96B0] truncate">
                  Verification • Deposit / Withdrawal • Feedback &amp; Help
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Member Support"
              className="w-9 h-9 rounded-[7px] bg-[#252B3D] hover:bg-[#323952] text-[#DCE1EE] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          {errorMsg && (
            <div className="px-4 py-2 bg-[#EC5543]/15 border-b border-[#EC5543]/35 text-[12px] text-[#FF9C93] flex items-center gap-2 shrink-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Split Body */}
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Left List Column */}
            <div
              className={`w-full md:w-[340px] lg:w-[380px] border-r border-[#2A3144] bg-[#181C29] flex flex-col min-h-0 shrink-0 ${
                selectedTicketId ? 'hidden md:flex' : 'flex'
              }`}
            >
              {/* Search & Filters */}
              <div className="p-3 border-b border-[#262C3E] flex flex-col gap-2.5 shrink-0">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#7A829B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search name, email, ID, TRX..."
                    className="w-full h-[36px] pl-9 pr-3 rounded-[6px] bg-[#22283A] border border-[#323A52] text-[12.5px] text-white placeholder-[#68708B] focus:outline-none focus:border-[#0095FF]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'open', 'answered', 'closed'] as StatusFilter[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`h-[26px] px-2.5 rounded-full text-[11px] font-bold capitalize cursor-pointer transition-colors ${
                        statusFilter === st
                          ? 'bg-[#0095FF] text-white'
                          : 'bg-[#252B3D] text-[#9AA2B8] hover:text-white'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'All Topics' },
                      { id: 'verification', label: 'Verification' },
                      { id: 'deposit_withdrawal', label: 'Deposit / WD' },
                      { id: 'other', label: 'Other' },
                    ] as Array<{ id: SubjectFilter; label: string }>
                  ).map((sf) => (
                    <button
                      key={sf.id}
                      type="button"
                      onClick={() => setSubjectFilter(sf.id)}
                      className={`h-[24px] px-2 rounded-[4px] text-[10.5px] font-semibold cursor-pointer transition-colors ${
                        subjectFilter === sf.id
                          ? 'bg-[#36415E] text-white border border-[#526592]'
                          : 'bg-[#1E2434] text-[#848CA6] border border-transparent hover:text-white'
                      }`}
                    >
                      {sf.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Tickets List */}
              <div className="flex-1 overflow-y-auto dark-scroll divide-y divide-[#252B3C]">
                {loadingTickets ? (
                  <div className="flex items-center justify-center py-12 text-[#8E96B0] gap-2 text-[13px]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading tickets...</span>
                  </div>
                ) : filteredTickets.length === 0 ? (
                  <div className="text-center py-14 px-4 text-[13px] text-[#7D859F]">
                    No support requests match this filter.
                  </div>
                ) : (
                  filteredTickets.map((tk) => {
                    const active = tk.ticketId === selectedTicketId;
                    const badge = statusBadge(tk.status);
                    return (
                      <button
                        key={tk.ticketId}
                        type="button"
                        onClick={() => setSelectedTicketId(tk.ticketId)}
                        className={`w-full px-3.5 py-3 text-left transition-colors cursor-pointer flex flex-col gap-1 ${
                          active ? 'bg-[#252E46]' : 'hover:bg-[#1E2435]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[13px] font-bold text-white truncate">
                              {tk.userName}
                            </span>
                            {tk.unreadByAdmin > 0 && (
                              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5A623] text-[#141720] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                                {tk.unreadByAdmin}
                              </span>
                            )}
                          </div>
                          <span className="text-[10.5px] text-[#7D859F] shrink-0 tabular-nums">
                            {formatTimeShort(tk.lastMessageAtMs)}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-1.5 py-[1px] rounded bg-[#2B3348] text-[10px] font-semibold text-[#C9D2E8]">
                            {tk.subjectLabel}
                          </span>
                          <span
                            className={`px-1.5 py-[1px] rounded border text-[9.5px] font-bold ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                          {tk.transactionId && (
                            <span className="text-[10px] font-semibold text-[#2CE07F]">
                              {tk.transactionId}
                            </span>
                          )}
                        </div>
                        <div className="text-[11.5px] text-[#8E96B0] truncate">
                          {tk.lastMessageSenderRole === 'admin' ? 'You: ' : ''}
                          {tk.lastMessageText}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right Conversation Pane */}
            <div
              className={`flex-1 flex flex-col min-w-0 min-h-0 bg-[#131722] ${
                selectedTicketId ? 'flex' : 'hidden md:flex'
              }`}
            >
              {!selectedTicket ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 text-[#7D859F]">
                  <MessageSquareText className="w-10 h-10 mb-3 opacity-50" />
                  <div className="text-[15px] font-bold text-[#B8C0D6]">
                    Select a member request
                  </div>
                  <div className="text-[12.5px] mt-1 max-w-[300px]">
                    Read user messages, review screenshots, and send instant replies from here.
                  </div>
                </div>
              ) : (
                <>
                  {/* Thread Header */}
                  <div className="px-4 py-3 bg-[#1A1F2D] border-b border-[#2A3144] flex flex-wrap items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedTicketId(null)}
                        aria-label="Back to list"
                        className="md:hidden w-8 h-8 rounded-full bg-[#272E42] flex items-center justify-center text-white cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[14px] font-extrabold text-white truncate">
                            {selectedTicket.userName}
                          </span>
                          <span className="text-[11.5px] text-[#8E96B0] truncate">
                            {selectedTicket.userEmail}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9AA2B8] mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span>ID: {selectedTicket.accountUid || 'N/A'}</span>
                          <span>• {selectedTicket.subjectLabel}</span>
                          {selectedTicket.transactionId && (
                            <span className="text-[#2CE07F] font-semibold">
                              • {selectedTicket.transactionId}{' '}
                              {selectedTicket.transactionSummary
                                ? `(${selectedTicket.transactionSummary})`
                                : ''}
                            </span>
                          )}
                        </div>
                        {selectedTicket.subIssue && (
                          <div className="text-[11px] text-[#FFC470] mt-0.5">
                            {selectedTicket.subIssue}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {selectedTicket.status !== 'closed' ? (
                        <button
                          type="button"
                          disabled={statusUpdating}
                          onClick={() => void handleSetStatus('closed')}
                          className="h-[30px] px-3 rounded-[6px] bg-[#2B3144] hover:bg-[#38405A] text-[#DCE1EE] text-[11.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2CE07F]" />
                          <span>Close Ticket</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={statusUpdating}
                          onClick={() => void handleSetStatus('open')}
                          className="h-[30px] px-3 rounded-[6px] bg-[#2B3144] hover:bg-[#38405A] text-[#FFC470] text-[11.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Reopen</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Messages */}
                  <div className="flex-1 overflow-y-auto dark-scroll p-4 flex flex-col gap-3">
                    {loadingMessages ? (
                      <div className="flex items-center justify-center py-10 text-[#8E96B0] gap-2 text-[13px]">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading conversation...</span>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isAdmin = msg.senderRole === 'admin';
                        return (
                          <div
                            key={msg.messageId}
                            className={`max-w-[82%] flex flex-col ${
                              isAdmin ? 'self-end' : 'self-start'
                            }`}
                          >
                            <div
                              className={`rounded-[10px] px-3.5 py-2.5 text-[13px] leading-relaxed ${
                                isAdmin
                                  ? 'bg-[#0085FC]/24 border border-[#0085FC]/45 text-white'
                                  : 'bg-[#22283A] border border-[#323A52] text-[#E6EBF7]'
                              }`}
                            >
                              <div className="text-[10.5px] font-bold text-[#9DB1D4] mb-1 flex items-center gap-2">
                                <span>{isAdmin ? 'Support Team (You)' : msg.senderName}</span>
                                <span className="font-normal opacity-75">
                                  {formatTimeShort(msg.createdAtMs)}
                                </span>
                              </div>
                              {msg.text && (
                                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                              )}
                              {msg.attachments.length > 0 && (
                                <div className="mt-2 flex flex-wrap gap-2">
                                  {msg.attachments.map((src, idx) => (
                                    <button
                                      key={`${msg.messageId}-att-${idx}`}
                                      type="button"
                                      onClick={() => setLightboxSrc(src)}
                                      className="rounded-[6px] overflow-hidden border border-white/15 hover:border-[#0095FF] cursor-pointer"
                                    >
                                      <img
                                        src={src}
                                        alt={msg.attachmentNames[idx] || 'Attachment'}
                                        className="w-[110px] h-[82px] object-cover block"
                                      />
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick Replies + Composer */}
                  <div className="p-3 bg-[#1A1F2D] border-t border-[#2A3144] flex flex-col gap-2 shrink-0">
                    <div className="flex flex-wrap gap-1.5">
                      {ADMIN_QUICK_REPLIES.map((qr) => (
                        <button
                          key={qr.label}
                          type="button"
                          onClick={() => setReplyDraft(qr.text)}
                          className="h-[26px] px-2.5 rounded-full bg-[#262D42] hover:bg-[#313B57] text-[10.5px] font-semibold text-[#C8D3EC] cursor-pointer transition-colors"
                        >
                          {qr.label}
                        </button>
                      ))}
                    </div>

                    {replyAttachments.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {replyAttachments.map((att, idx) => (
                          <div key={`${att.name}-${idx}`} className="relative">
                            <img
                              src={att.dataUrl}
                              alt={att.name}
                              className="w-[52px] h-[52px] rounded-[6px] object-cover border border-[#3E455C]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setReplyAttachments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="absolute -top-1.5 -right-1.5 w-[18px] h-[18px] rounded-full bg-[#EC5543] text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <form onSubmit={handleSendReply} className="flex items-center gap-2">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => {
                          void handleAttach(e.target.files);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={compressing || replyAttachments.length >= 3}
                        className="h-[42px] w-[42px] rounded-[6px] bg-[#262D42] hover:bg-[#323B54] text-[#C8CEDE] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                      >
                        {compressing ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Paperclip className="w-4 h-4" />
                        )}
                      </button>
                      <input
                        type="text"
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Type reply or feedback guidance..."
                        className="flex-1 h-[42px] px-3.5 rounded-[6px] bg-[#22283A] border border-[#343C54] text-[13.5px] text-white placeholder-[#68708B] focus:outline-none focus:border-[#0095FF]"
                      />
                      <button
                        type="submit"
                        disabled={
                          sending || (!replyDraft.trim() && replyAttachments.length === 0)
                        }
                        className="h-[42px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-50 text-white text-[13px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {sending ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>Reply</span>
                      </button>
                    </form>
                  </div>
                </>
              )}
            </div>
          </div>

          {lightboxSrc && (
            <div
              onClick={() => setLightboxSrc(null)}
              className="fixed inset-0 z-[130] bg-black/85 flex items-center justify-center p-4 cursor-pointer"
            >
              <button
                type="button"
                onClick={() => setLightboxSrc(null)}
                className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              <img
                src={lightboxSrc}
                alt="Preview"
                className="max-w-full max-h-[85vh] rounded-[8px] object-contain"
                onClick={(e) => e.stopPropagation()}
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
