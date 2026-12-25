import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  Check,
  Copy,
  Headphones,
  Loader2,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  auth,
  markSupportChatReadByUser,
  sendUserSupportMessage,
  subscribeAuthUser,
  subscribeMySupportChat,
  subscribeSupportMessages,
  SupportChatRecord,
  SupportMessageRecord,
} from '../firebase';

interface EpaySupportChatModalProps {
  open: boolean;
  methodId: string;
  methodName: string;
  methodIcon?: string;
  orderId: string;
  amount: number;
  currency: string;
  accountUid?: string;
  userEmail?: string;
  userName?: string;
  isLightTheme?: boolean;
  onClose: () => void;
}

function formatMessageTime(ms: number): string {
  if (!ms) return '';
  const d = new Date(ms);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function formatCleanNum(val: number): string {
  if (!Number.isFinite(val)) return '0';
  return Number.isInteger(val)
    ? String(val)
    : val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const EpaySupportChatModal: React.FC<EpaySupportChatModalProps> = ({
  open,
  methodId,
  methodName,
  methodIcon,
  orderId,
  amount,
  currency,
  accountUid,
  userEmail,
  userName,
  isLightTheme = false,
  onClose,
}) => {
  const [authUser, setAuthUser] = useState(auth.currentUser);
  const [chatMeta, setChatMeta] = useState<SupportChatRecord | null>(null);
  const [messages, setMessages] = useState<SupportMessageRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedOrder, setCopiedOrder] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const unsub = subscribeAuthUser((u) => setAuthUser(u));
    return () => unsub();
  }, []);

  const isVerifiedSignedIn = Boolean(authUser && authUser.emailVerified);
  const ownerUid = authUser?.uid || '';

  useEffect(() => {
    if (!open || !isVerifiedSignedIn || !ownerUid) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    const unsubChat = subscribeMySupportChat(
      ownerUid,
      (next) => {
        setChatMeta(next);
        if (next && next.unreadByUser > 0) {
          void markSupportChatReadByUser(ownerUid);
        }
      },
      () => {
        // Keep UI graceful on permission/network issue
      }
    );

    const unsubMsgs = subscribeSupportMessages(
      ownerUid,
      (list) => {
        setMessages(list);
        setLoading(false);
      },
      () => {
        setLoading(false);
        setErrorMsg('Unable to load live messages right now. Please try again.');
      }
    );

    return () => {
      unsubChat();
      unsubMsgs();
    };
  }, [open, isVerifiedSignedIn, ownerUid]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, 80);
    return () => window.clearTimeout(t);
  }, [messages.length, open]);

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

  const resolvedMethodIcon = useMemo(() => {
    if (methodIcon) return methodIcon;
    const lower = `${methodId} ${methodName}`.toLowerCase();
    if (lower.includes('nagad')) return '/assets/icons/payments/nagad.png';
    return '/assets/icons/payments/bkash.png';
  }, [methodIcon, methodId, methodName]);

  const quickIntroText = useMemo(
    () =>
      `Hello Support, I want to complete my ${methodName} deposit of ${formatCleanNum(amount)} ${currency}. Order ID: ${orderId}`,
    [amount, currency, methodName, orderId]
  );

  const hasSentForCurrentOrder = useMemo(
    () => messages.some((m) => m.senderRole === 'user' && m.orderId === orderId),
    [messages, orderId]
  );

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? draft).trim();
    if (!textToSend || sending || !isVerifiedSignedIn) return;
    setSending(true);
    setErrorMsg(null);
    try {
      await sendUserSupportMessage({
        text: textToSend,
        accountUid,
        userName: userName || authUser?.displayName || undefined,
        methodId,
        methodName,
        orderId,
        amount,
        currency,
      });
      if (!overrideText) {
        setDraft('');
      }
      inputRef.current?.focus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('AUTH_REQUIRED')) {
        setErrorMsg('Please sign in with a verified email account to chat with support.');
      } else {
        setErrorMsg('Message could not be sent. Please check your connection and retry.');
      }
    } finally {
      setSending(false);
    }
  };

  const handleCopyOrder = () => {
    if (!orderId) return;
    try {
      void navigator.clipboard?.writeText(orderId);
      setCopiedOrder(true);
      window.setTimeout(() => setCopiedOrder(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const colors = isLightTheme
    ? {
        bg: '#FFFFFF',
        subBg: '#F1F5F9',
        border: '#D8E0EB',
        title: '#0F172A',
        text: '#1E293B',
        muted: '#64748B',
        userBubble: '#0088FF',
        adminBubble: '#E2E8F0',
        adminText: '#0F172A',
        inputBg: '#F8FAFC',
      }
    : {
        bg: '#1A2130',
        subBg: '#131926',
        border: '#2B3548',
        title: '#FFFFFF',
        text: '#E2E8F0',
        muted: '#94A3B8',
        userBubble: '#0088FF',
        adminBubble: '#252F42',
        adminText: '#F1F5F9',
        inputBg: '#121824',
      };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onClose}
          className="fixed inset-0 z-[95] bg-black/68 backdrop-blur-[6px] flex items-end sm:items-center justify-center sm:p-4 font-['Roboto',Arial,Helvetica,sans-serif]"
        >
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-[460px] h-[88dvh] sm:h-[640px] max-h-[92dvh] rounded-t-[16px] sm:rounded-[14px] flex flex-col overflow-hidden shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
            style={{
              backgroundColor: colors.bg,
              border: `1px solid ${colors.border}`,
            }}
          >
            {/* Header */}
            <div
              className="px-4 py-3.5 flex items-center justify-between gap-3 shrink-0"
              style={{
                backgroundColor: colors.subBg,
                borderBottom: `1px solid ${colors.border}`,
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-[38px] h-[38px] rounded-[10px] bg-[#F5A623]/15 border border-[#F5A623]/45 flex items-center justify-center shrink-0 relative">
                  <Headphones className="w-[18px] h-[18px] text-[#FFC470]" />
                  <span className="w-2.5 h-2.5 rounded-full bg-[#18B85B] border-2 border-[#131926] absolute -bottom-0.5 -right-0.5" />
                </div>
                <div className="min-w-0">
                  <div
                    className="text-[14.5px] font-extrabold leading-tight truncate"
                    style={{ color: colors.title }}
                  >
                    E-Pay Deposit Support
                  </div>
                  <div className="text-[11.5px] font-medium flex items-center gap-1.5 mt-0.5 text-[#18B85B]">
                    <span>Live Chat</span>
                    <span style={{ color: colors.muted }}>&bull; {methodName}</span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close support chat"
                className="w-[34px] h-[34px] rounded-[8px] flex items-center justify-center cursor-pointer transition-colors hover:opacity-80"
                style={{
                  backgroundColor: isLightTheme ? '#E2E8F0' : '#232C3F',
                  color: colors.title,
                }}
              >
                <X className="w-[17px] h-[17px]" />
              </button>
            </div>

            {/* Attached Deposit Order Context Bar */}
            <div
              className="px-4 py-2.5 flex items-center justify-between gap-2.5 shrink-0"
              style={{
                backgroundColor: isLightTheme ? '#F8FAFC' : '#161D2B',
                borderBottom: `1px solid ${colors.border}`,
              }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-[30px] h-[30px] rounded-[7px] bg-white p-1 flex items-center justify-center shrink-0">
                  <img
                    src={resolvedMethodIcon}
                    alt={methodName}
                    className="w-full h-full object-contain"
                    draggable={false}
                  />
                </div>
                <div className="min-w-0">
                  <div
                    className="text-[12px] font-bold leading-tight truncate tabular-nums"
                    style={{ color: colors.title }}
                  >
                    {formatCleanNum(amount)} {currency} &bull; {methodName}
                  </div>
                  <div className="text-[11px] tabular-nums" style={{ color: colors.muted }}>
                    Order ID: {orderId}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCopyOrder}
                className="shrink-0 h-[28px] px-2.5 rounded-[6px] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                style={{
                  backgroundColor: isLightTheme ? '#E2E8F0' : '#232C3F',
                  color: copiedOrder ? '#18B85B' : colors.text,
                }}
              >
                {copiedOrder ? (
                  <>
                    <Check className="w-3 h-3" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>

            {/* Messages Area */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-4 flex flex-col gap-3 dark-scroll">
              {!isVerifiedSignedIn ? (
                <div className="my-auto text-center px-4 py-6 flex flex-col items-center gap-2.5">
                  <div className="w-12 h-12 rounded-full bg-[#F5A623]/15 border border-[#F5A623]/40 flex items-center justify-center">
                    <AlertCircle className="w-6 h-6 text-[#FFC470]" />
                  </div>
                  <div className="text-[14px] font-bold" style={{ color: colors.title }}>
                    Sign in required
                  </div>
                  <p className="text-[12.5px] leading-relaxed" style={{ color: colors.muted }}>
                    Please sign in with your verified account email to message our live support team
                    and receive {methodName} deposit instructions.
                  </p>
                </div>
              ) : loading ? (
                <div className="my-auto flex flex-col items-center gap-2 py-8">
                  <Loader2 className="w-6 h-6 text-[#0088FF] animate-spin" />
                  <span className="text-[12px]" style={{ color: colors.muted }}>
                    Connecting to live support...
                  </span>
                </div>
              ) : (
                <>
                  {/* Friendly welcome hint */}
                  <div
                    className="rounded-[10px] px-3.5 py-2.5 text-[12px] leading-relaxed flex items-start gap-2.5"
                    style={{
                      backgroundColor: isLightTheme ? '#EFF6FF' : '#1E2A3F',
                      border: `1px solid ${isLightTheme ? '#BFDBFE' : '#2E4366'}`,
                      color: isLightTheme ? '#1E3A8A' : '#CFE3FF',
                    }}
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#3B82F6]" />
                    <div>
                      <strong>{methodName}</strong> automatic payment is temporarily unavailable.
                      Send a message below and our support team will reply live with step-by-step
                      deposit instructions.
                    </div>
                  </div>

                  {chatMeta?.status === 'closed' && (
                    <div
                      className="rounded-[8px] px-3 py-1.5 text-[11.5px] text-center font-semibold"
                      style={{
                        backgroundColor: isLightTheme ? '#F1F5F9' : '#222A3A',
                        color: colors.muted,
                      }}
                    >
                      Previous chat was marked resolved. Sending a message will reopen it.
                    </div>
                  )}

                  {messages.length === 0 ? (
                    <div className="mt-4 flex flex-col items-center text-center gap-3 px-2">
                      <p className="text-[12.5px]" style={{ color: colors.muted }}>
                        No messages yet. Start a live chat with our support team:
                      </p>
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => void handleSend(quickIntroText)}
                        className="w-full rounded-[10px] px-4 py-3 text-[12.5px] font-semibold text-left leading-snug bg-[#0088FF]/12 hover:bg-[#0088FF]/20 border border-[#0088FF]/45 cursor-pointer transition-colors"
                        style={{ color: isLightTheme ? '#0B4F9E' : '#8FC9FF' }}
                      >
                        <div className="text-[10.5px] font-extrabold uppercase tracking-[0.04em] text-[#3B82F6] mb-1">
                          Tap to send deposit request
                        </div>
                        “{quickIntroText}”
                      </button>
                    </div>
                  ) : (
                    messages.map((msg) => {
                      const isUser = msg.senderRole === 'user';
                      return (
                        <div
                          key={msg.messageId}
                          className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                        >
                          <div
                            className="max-w-[84%] rounded-[12px] px-3.5 py-2.5 text-[13px] leading-[1.45] whitespace-pre-wrap break-words shadow-sm"
                            style={{
                              backgroundColor: isUser ? colors.userBubble : colors.adminBubble,
                              color: isUser ? '#FFFFFF' : colors.adminText,
                              borderBottomRightRadius: isUser ? '4px' : '12px',
                              borderBottomLeftRadius: isUser ? '12px' : '4px',
                            }}
                          >
                            {!isUser && (
                              <div className="text-[10.5px] font-extrabold uppercase tracking-[0.03em] text-[#FFC470] mb-0.5">
                                Support Team
                              </div>
                            )}
                            <div>{msg.text}</div>
                            <div
                              className="mt-1 text-[10px] tabular-nums text-right"
                              style={{
                                color: isUser ? 'rgba(255,255,255,0.78)' : colors.muted,
                              }}
                            >
                              {formatMessageTime(msg.createdAtMs)}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}

                  {messages.length > 0 && !hasSentForCurrentOrder && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => void handleSend(quickIntroText)}
                      className="self-center mt-1 px-3 py-1.5 rounded-full text-[11px] font-bold bg-[#F5A623]/15 hover:bg-[#F5A623]/25 border border-[#F5A623]/45 text-[#FFC470] cursor-pointer transition-colors"
                    >
                      + Attach Order #{orderId} ({formatCleanNum(amount)} {currency})
                    </button>
                  )}

                  <div ref={endRef} />
                </>
              )}
            </div>

            {/* Error Banner */}
            {errorMsg && (
              <div className="px-4 py-2 bg-[#DE4A3F]/15 border-t border-[#DE4A3F]/40 text-[#FF8C82] text-[11.5px] font-semibold flex items-center gap-2 shrink-0">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{errorMsg}</span>
              </div>
            )}

            {/* Composer */}
            {isVerifiedSignedIn && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
                className="px-3 py-3 flex items-end gap-2 shrink-0"
                style={{
                  backgroundColor: colors.subBg,
                  borderTop: `1px solid ${colors.border}`,
                }}
              >
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSend();
                    }
                  }}
                  placeholder={`Write a message for ${methodName} support...`}
                  maxLength={2000}
                  className="flex-1 min-h-[42px] max-h-[110px] resize-none rounded-[10px] px-3.5 py-2.5 text-[13px] outline-none leading-snug"
                  style={{
                    backgroundColor: colors.inputBg,
                    border: `1px solid ${colors.border}`,
                    color: colors.title,
                  }}
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="Send message"
                  className="w-[42px] h-[42px] rounded-[10px] bg-[#0088FF] hover:bg-[#1A96FF] disabled:opacity-45 disabled:cursor-not-allowed text-white flex items-center justify-center shrink-0 cursor-pointer transition-all"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-[17px] h-[17px]" />
                  )}
                </button>
              </form>
            )}

            {userEmail && (
              <div
                className="px-4 pb-2 text-[10px] text-center truncate shrink-0"
                style={{ backgroundColor: colors.subBg, color: colors.muted }}
              >
                Connected as {userEmail}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
