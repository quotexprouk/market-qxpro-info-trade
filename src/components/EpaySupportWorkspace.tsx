import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Headphones,
  Loader2,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react';
import {
  markSupportChatReadByAdmin,
  sendAdminSupportReply,
  setSupportChatStatus,
  subscribeAllSupportChats,
  subscribeSupportMessages,
  SupportChatRecord,
  SupportMessageRecord,
} from '../firebase';

interface EpaySupportOverlayProps {
  open: boolean;
  onClose: () => void;
}

type FilterMode = 'all' | 'open' | 'unread' | 'closed';

const QUICK_REPLIES = [
  {
    label: 'Ask Method & Amount',
    text: 'Hello! Please confirm your deposit method (bKash/Nagad) and exact amount so we can share the active payment instructions.',
  },
  {
    label: 'Ask TRX ID',
    text: 'After sending the payment, please share your Sender Number, Transaction ID (TRX ID), and Order ID here so we can credit your balance quickly.',
  },
  {
    label: 'Verifying',
    text: 'Thank you! We received your details and are verifying the payment now. Your Live Balance will be updated shortly.',
  },
  {
    label: 'Deposit Completed',
    text: 'Your deposit has been verified and added to your Live Balance. Thank you for trading with Quotex!',
  },
];

function formatShortTime(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatFullTime(ms: number): string {
  if (!ms) return '';
  return new Date(ms).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function getMethodIcon(methodId: string, methodName: string): string {
  const lower = `${methodId} ${methodName}`.toLowerCase();
  if (lower.includes('nagad')) return '/assets/icons/payments/nagad.png';
  return '/assets/icons/payments/bkash.png';
}

function formatAmountClean(amount: number): string {
  if (!Number.isFinite(amount)) return '0';
  return Number.isInteger(amount)
    ? String(amount)
    : amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const EpaySupportOverlay: React.FC<EpaySupportOverlayProps> = ({ open, onClose }) => {
  const [chats, setChats] = useState<SupportChatRecord[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessageRecord[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [replyDraft, setReplyDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);

  // Live subscription to all E-Pay support threads
  useEffect(() => {
    if (!open) return;
    setLoadingChats(true);
    setErrorMsg(null);
    const unsub = subscribeAllSupportChats(
      (list) => {
        setChats(list);
        setLoadingChats(false);
      },
      () => {
        setLoadingChats(false);
        setErrorMsg('Unable to load live support chats. Please verify admin permissions.');
      }
    );
    return () => unsub();
  }, [open]);

  const selectedChat = useMemo(
    () => chats.find((c) => c.chatId === selectedChatId) ?? null,
    [chats, selectedChatId]
  );

  // Live subscription to selected thread messages
  useEffect(() => {
    if (!open || !selectedChatId) {
      setMessages([]);
      return;
    }
    setLoadingMessages(true);
    const unsub = subscribeSupportMessages(
      selectedChatId,
      (list) => {
        setMessages(list);
        setLoadingMessages(false);
      },
      () => {
        setLoadingMessages(false);
      }
    );
    return () => unsub();
  }, [open, selectedChatId]);

  // Clear unreadByAdmin when admin is viewing the thread
  useEffect(() => {
    if (!open || !selectedChat || selectedChat.unreadByAdmin <= 0) return;
    void markSupportChatReadByAdmin(selectedChat.chatId);
  }, [open, selectedChat]);

  useEffect(() => {
    if (!open || !selectedChatId) return;
    const t = window.setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 70);
    return () => window.clearTimeout(t);
  }, [messages.length, open, selectedChatId]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  const counts = useMemo(() => {
    const openCount = chats.filter((c) => c.status === 'open').length;
    const unreadCount = chats.filter((c) => c.unreadByAdmin > 0).length;
    const closedCount = chats.filter((c) => c.status === 'closed').length;
    return { all: chats.length, open: openCount, unread: unreadCount, closed: closedCount };
  }, [chats]);

  const filteredChats = useMemo(() => {
    const q = search.trim().toLowerCase();
    return chats.filter((c) => {
      if (filter === 'open' && c.status !== 'open') return false;
      if (filter === 'unread' && c.unreadByAdmin <= 0) return false;
      if (filter === 'closed' && c.status !== 'closed') return false;
      if (!q) return true;
      return (
        c.userName.toLowerCase().includes(q) ||
        c.userEmail.toLowerCase().includes(q) ||
        c.accountUid.toLowerCase().includes(q) ||
        c.orderId.toLowerCase().includes(q) ||
        c.methodName.toLowerCase().includes(q) ||
        c.lastMessageText.toLowerCase().includes(q)
      );
    });
  }, [chats, filter, search]);

  const handleSendReply = async (customText?: string) => {
    if (!selectedChat) return;
    const text = (customText ?? replyDraft).trim();
    if (!text || sending) return;
    setSending(true);
    setErrorMsg(null);
    try {
      await sendAdminSupportReply({
        chatId: selectedChat.chatId,
        text,
        orderId: selectedChat.orderId,
        methodName: selectedChat.methodName,
        amount: selectedChat.amount,
        currency: selectedChat.currency,
      });
      if (!customText) {
        setReplyDraft('');
      }
      composerRef.current?.focus();
    } catch {
      setErrorMsg('Failed to send reply. Please check your connection and retry.');
    } finally {
      setSending(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedChat || statusUpdating) return;
    const nextStatus = selectedChat.status === 'open' ? 'closed' : 'open';
    setStatusUpdating(true);
    try {
      await setSupportChatStatus(selectedChat.chatId, nextStatus);
    } catch {
      setErrorMsg('Failed to update conversation status.');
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
          transition={{ duration: 0.16 }}
          className="keep-light-text fixed inset-0 z-[126] bg-[#121520]/94 backdrop-blur-[5px] flex flex-col font-['Roboto',Arial,Helvetica,sans-serif] text-white"
        >
          {/* Top Header */}
          <header className="h-[60px] px-4 sm:px-6 bg-[#1B2030] border-b border-[#2E354B] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onClose}
                className="w-[34px] h-[34px] rounded-[7px] bg-[#262C40] hover:bg-[#313954] border border-[#363F5A] flex items-center justify-center text-[#D6DBE8] hover:text-white cursor-pointer transition-colors shrink-0"
                aria-label="Back to VIP Access"
              >
                <ArrowLeft className="w-[17px] h-[17px]" />
              </button>
              <div className="w-[36px] h-[36px] rounded-[8px] bg-[#2A2112] border border-[#F5A623]/55 flex items-center justify-center shrink-0">
                <Headphones className="w-[18px] h-[18px] text-[#FFC470]" />
              </div>
              <div className="min-w-0">
                <h1 className="text-[15px] sm:text-[16.5px] font-extrabold text-white leading-tight truncate">
                  bKash / Nagad Live Support
                </h1>
                <div className="text-[11px] text-[#8E96B0] flex items-center gap-1.5 mt-0.5 tabular-nums">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#2CE07F]" />
                  <span>{counts.open} Open</span>
                  {counts.unread > 0 && (
                    <span className="text-[#FFC470] font-bold">&bull; {counts.unread} Unread</span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="w-[34px] h-[34px] rounded-[7px] bg-[#262C40] hover:bg-[#313954] border border-[#363F5A] flex items-center justify-center text-[#D6DBE8] hover:text-white cursor-pointer transition-colors shrink-0"
            >
              <X className="w-[17px] h-[17px]" />
            </button>
          </header>

          {errorMsg && (
            <div className="px-4 py-2 bg-[#DE4A3F]/15 border-b border-[#EC5543]/40 text-[#FF8C82] text-[12px] font-semibold flex items-center gap-2 shrink-0">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Split Body: Left Thread List / Right Live Chat */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Thread List Pane */}
            <aside
              className={`${
                selectedChatId ? 'hidden md:flex' : 'flex'
              } w-full md:w-[340px] lg:w-[370px] flex-col bg-[#181C29] border-r border-[#2C3348] shrink-0`}
            >
              {/* Search & Filter */}
              <div className="p-3 border-b border-[#2C3348] flex flex-col gap-2.5 shrink-0">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7F88A4] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search user, email, ID, order..."
                    className="w-full h-[36px] pl-9 pr-3 rounded-[7px] bg-[#121622] border border-[#2C3348] focus:border-[#F5A623]/70 text-[12.5px] text-white placeholder:text-[#6E7792] outline-none"
                  />
                </div>

                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      ['all', `All (${counts.all})`],
                      ['open', `Open (${counts.open})`],
                      ['unread', `New (${counts.unread})`],
                      ['closed', `Done (${counts.closed})`],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setFilter(key)}
                      className={`h-[28px] rounded-[6px] text-[10.5px] font-bold cursor-pointer transition-colors truncate px-1 ${
                        filter === key
                          ? 'bg-[#F5A623]/20 border border-[#F5A623]/70 text-[#FFC470]'
                          : 'bg-[#121622] border border-[#2C3348] text-[#8E96B0] hover:text-white'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Conversation List */}
              <div className="flex-1 min-h-0 overflow-y-auto dark-scroll">
                {loadingChats ? (
                  <div className="py-12 flex flex-col items-center gap-2 text-[#8E96B0] text-[12px]">
                    <Loader2 className="w-5 h-5 animate-spin text-[#FFC470]" />
                    <span>Loading support threads...</span>
                  </div>
                ) : filteredChats.length === 0 ? (
                  <div className="py-12 px-6 text-center flex flex-col items-center gap-2">
                    <MessageSquare className="w-7 h-7 text-[#555E79]" />
                    <div className="text-[13px] font-bold text-[#CBD3E6]">No chats found</div>
                    <p className="text-[11.5px] text-[#7E87A3]">
                      Messages from users on bKash &amp; Nagad deposit pages will appear here live.
                    </p>
                  </div>
                ) : (
                  filteredChats.map((chat) => {
                    const isSelected = chat.chatId === selectedChatId;
                    const hasUnread = chat.unreadByAdmin > 0;
                    return (
                      <button
                        key={chat.chatId}
                        type="button"
                        onClick={() => setSelectedChatId(chat.chatId)}
                        className={`w-full px-3.5 py-3 border-b border-[#252C3E] flex items-start gap-3 text-left cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#252C40] border-l-[3px] border-l-[#F5A623]'
                            : hasUnread
                            ? 'bg-[#212432] hover:bg-[#262B3C]'
                            : 'hover:bg-[#1E2333]'
                        }`}
                      >
                        <div className="w-[38px] h-[38px] rounded-[8px] bg-white p-1 flex items-center justify-center shrink-0 mt-0.5">
                          <img
                            src={getMethodIcon(chat.methodId, chat.methodName)}
                            alt={chat.methodName}
                            className="w-full h-full object-contain"
                            draggable={false}
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[13px] font-extrabold text-white truncate">
                              {chat.userName}
                            </span>
                            <span className="text-[10.5px] text-[#7F88A4] shrink-0 tabular-nums">
                              {formatShortTime(chat.lastMessageAtMs)}
                            </span>
                          </div>

                          <div className="text-[11px] text-[#8E96B0] truncate mt-0.5 tabular-nums">
                            {chat.methodName} &bull; {formatAmountClean(chat.amount)}{' '}
                            {chat.currency}
                            {chat.orderId ? ` • #${chat.orderId}` : ''}
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-1">
                            <span
                              className={`text-[11.5px] truncate ${
                                hasUnread ? 'text-white font-semibold' : 'text-[#8E96B0]'
                              }`}
                            >
                              {chat.lastMessageSenderRole === 'admin' ? 'You: ' : ''}
                              {chat.lastMessageText || 'Opened live support'}
                            </span>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {chat.status === 'closed' && (
                                <span className="px-1.5 py-0.5 rounded-[4px] bg-[#2CE07F]/15 text-[#2CE07F] text-[9.5px] font-bold">
                                  Done
                                </span>
                              )}
                              {hasUnread && (
                                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#F5A623] text-[#141720] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                                  {chat.unreadByAdmin}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>

            {/* Active Chat Conversation Pane */}
            <section
              className={`${
                selectedChatId ? 'flex' : 'hidden md:flex'
              } flex-1 min-w-0 flex-col bg-[#141824]`}
            >
              {!selectedChat ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center px-6 gap-2.5">
                  <div className="w-14 h-14 rounded-[14px] bg-[#212636] border border-[#2F374E] flex items-center justify-center">
                    <Headphones className="w-7 h-7 text-[#FFC470]/80" />
                  </div>
                  <div className="text-[15px] font-extrabold text-white">
                    Select a conversation
                  </div>
                  <p className="text-[12.5px] text-[#8E96B0] max-w-[320px] leading-relaxed">
                    Choose any bKash or Nagad support chat from the left list to reply to users in
                    real time.
                  </p>
                </div>
              ) : (
                <>
                  {/* Conversation Header */}
                  <div className="px-4 py-3 bg-[#1C2132] border-b border-[#2C3348] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => setSelectedChatId(null)}
                        className="md:hidden w-[32px] h-[32px] rounded-[7px] bg-[#262C40] border border-[#363F5A] flex items-center justify-center text-white cursor-pointer shrink-0"
                        aria-label="Back to chat list"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>

                      <div className="w-[38px] h-[38px] rounded-[8px] bg-white p-1 flex items-center justify-center shrink-0">
                        <img
                          src={getMethodIcon(selectedChat.methodId, selectedChat.methodName)}
                          alt={selectedChat.methodName}
                          className="w-full h-full object-contain"
                          draggable={false}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="text-[14px] font-extrabold text-white truncate">
                          {selectedChat.userName}
                          <span className="ml-2 text-[11px] font-semibold text-[#8E96B0] tabular-nums">
                            UID: {selectedChat.accountUid}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#9AA3BE] truncate mt-0.5 tabular-nums">
                          {selectedChat.userEmail} &bull; {selectedChat.methodName} &bull;{' '}
                          <span className="text-[#FFC470] font-bold">
                            {formatAmountClean(selectedChat.amount)} {selectedChat.currency}
                          </span>
                          {selectedChat.orderId ? ` • Order #${selectedChat.orderId}` : ''}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={statusUpdating}
                      onClick={() => void handleToggleStatus()}
                      className={`h-[34px] px-3 rounded-[7px] text-[11.5px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 disabled:opacity-60 ${
                        selectedChat.status === 'open'
                          ? 'bg-[#0FAF59]/18 hover:bg-[#0FAF59]/28 border border-[#0FAF59]/55 text-[#2CE07F]'
                          : 'bg-[#262C40] hover:bg-[#313954] border border-[#3B445E] text-[#D6DBE8]'
                      }`}
                    >
                      {selectedChat.status === 'open' ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Mark Resolved</span>
                        </>
                      ) : (
                        <>
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Reopen</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Message Stream */}
                  <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-3 dark-scroll">
                    {loadingMessages ? (
                      <div className="my-auto flex flex-col items-center gap-2 text-[#8E96B0] text-[12px]">
                        <Loader2 className="w-5 h-5 animate-spin text-[#FFC470]" />
                        <span>Loading messages...</span>
                      </div>
                    ) : messages.length === 0 ? (
                      <div className="my-auto text-center text-[12.5px] text-[#8E96B0]">
                        No messages yet in this conversation.
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isAdminMsg = msg.senderRole === 'admin';
                        return (
                          <div
                            key={msg.messageId}
                            className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[82%] rounded-[12px] px-3.5 py-2.5 text-[13px] leading-[1.45] whitespace-pre-wrap break-words ${
                                isAdminMsg
                                  ? 'bg-[#2B6CB0] text-white rounded-br-[4px]'
                                  : 'bg-[#22283A] border border-[#323A52] text-[#EDF1F7] rounded-bl-[4px]'
                              }`}
                            >
                              <div className="flex items-center gap-2 mb-0.5 text-[10.5px] font-bold">
                                <span
                                  className={
                                    isAdminMsg ? 'text-[#DCEBFF]' : 'text-[#FFC470]'
                                  }
                                >
                                  {isAdminMsg ? 'Support Team (You)' : msg.senderName}
                                </span>
                                {msg.orderId && !isAdminMsg && (
                                  <span className="text-[10px] text-[#8E96B0] tabular-nums">
                                    #{msg.orderId}
                                  </span>
                                )}
                              </div>
                              <div>{msg.text}</div>
                              <div
                                className={`mt-1 text-[10px] tabular-nums text-right ${
                                  isAdminMsg ? 'text-white/75' : 'text-[#8E96B0]'
                                }`}
                              >
                                {formatFullTime(msg.createdAtMs)}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick Reply Chips */}
                  <div className="px-4 py-2 bg-[#181C29] border-t border-[#262C3F] flex items-center gap-1.5 overflow-x-auto shrink-0 no-scrollbar">
                    {QUICK_REPLIES.map((qr) => (
                      <button
                        key={qr.label}
                        type="button"
                        onClick={() => setReplyDraft(qr.text)}
                        className="shrink-0 h-[26px] px-2.5 rounded-full bg-[#22283A] hover:bg-[#2B3349] border border-[#323B54] text-[11px] font-semibold text-[#CBD3E6] hover:text-white cursor-pointer transition-colors"
                      >
                        {qr.label}
                      </button>
                    ))}
                  </div>

                  {/* Reply Composer */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendReply();
                    }}
                    className="p-3 bg-[#1C2132] border-t border-[#2C3348] flex items-end gap-2 shrink-0"
                  >
                    <textarea
                      ref={composerRef}
                      rows={2}
                      value={replyDraft}
                      onChange={(e) => setReplyDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleSendReply();
                        }
                      }}
                      placeholder={`Reply to ${selectedChat.userName} (${selectedChat.methodName})...`}
                      maxLength={2000}
                      className="flex-1 min-h-[46px] max-h-[120px] resize-none rounded-[9px] bg-[#121622] border border-[#2F374E] focus:border-[#4DB8FF]/80 px-3.5 py-2.5 text-[13px] text-white placeholder:text-[#6E7792] outline-none leading-snug"
                    />
                    <button
                      type="submit"
                      disabled={sending || !replyDraft.trim()}
                      className="h-[46px] px-4 rounded-[9px] bg-[#0088FF] hover:bg-[#1996FF] disabled:opacity-45 disabled:cursor-not-allowed text-white text-[13px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all shrink-0"
                    >
                      {sending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <Send className="w-4 h-4" />
                          <span className="hidden sm:inline">Send</span>
                        </>
                      )}
                    </button>
                  </form>
                </>
              )}
            </section>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
