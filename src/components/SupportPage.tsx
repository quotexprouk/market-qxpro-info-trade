import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronsUpDown,
  Image as ImageIcon,
  Loader2,
  Paperclip,
  Send,
  X,
} from 'lucide-react';
import {
  auth,
  compressSupportAttachment,
  createSupportTicket,
  markSupportTicketReadByUser,
  sendSupportTicketUserReply,
  subscribeMySupportTickets,
  subscribeSupportTicketMessages,
  SupportTicketMessageRecord,
  SupportTicketRecord,
  SupportTicketSubjectType,
} from '../firebase';
import type { FinancialTransactionRecord } from '../utils/financialHistory';

export interface DemoSupportAttachment {
  name: string;
  sizeLabel: string;
}

export interface DemoSupportReply {
  id: string;
  sender: 'user' | 'support';
  text: string;
  time: string;
}

export interface DemoSupportRequest {
  id: string;
  subject: 'Verification' | 'Deposit / Withdrawal' | 'Other issue';
  message: string;
  attachments: DemoSupportAttachment[];
  status: 'In review' | 'Answered';
  createdAt: string;
  replies: DemoSupportReply[];
}

interface SupportPageProps {
  requests?: DemoSupportRequest[];
  onCreateRequest?: (req: DemoSupportRequest) => void;
  onAddReply?: (requestId: string, text: string) => void;
  accountUid?: string;
  userName?: string;
  currencySymbol?: string;
  financialTransactions?: FinancialTransactionRecord[];
  authUid?: string | null;
}

type SupportTopTab = 'my-requests' | 'create-request' | 'faq';
type SupportSubject = 'Verification' | 'Deposit / Withdrawal' | 'Other issue';
type DepositWithdrawalIssue = 'deposit_missing' | 'withdrawal_missing';
type FaqCategoryId =
  | 'platform'
  | 'account'
  | 'verification'
  | 'payment'
  | 'payouts'
  | 'tournaments';

interface FaqItem {
  q: string;
  a: string;
}

interface CompressedAttachmentItem {
  name: string;
  dataUrl: string;
}

const CREATE_REQUEST_FAQS_LEFT: FaqItem[] = [
  {
    q: 'What are digital options?',
    a: 'Digital options are a modern financial trading instrument where you forecast whether an asset price will move higher (Buy) or lower (Sell) by a selected expiration time, with a fixed payout percentage shown before entering the trade.',
  },
  {
    q: 'What are the varieties of digital options?',
    a: 'You can trade classic currency pairs, crypto pairs, commodities, and OTC weekend/evening pairs with expirations ranging from 5 seconds up to 4 hours.',
  },
  {
    q: 'What is the gist of digital options trading?',
    a: 'You select an asset pair, set your expiration time and investment amount, then predict whether the closing price will be above or below your entry price at expiration.',
  },
  {
    q: 'How to learn quickly how to make money in the digital options market?',
    a: 'Start with a free refillable Demo Account ($10,000), study candle patterns using indicators like SMA/EMA/Bollinger Bands, and practice strict money management before switching to Live Account.',
  },
  {
    q: 'Does your trading platform have a demo account in order to understand the process of working with digital options without spending your own money?',
    a: 'Yes! Switch to the Demo Account anytime from the top-right balance dropdown. You can refill it back to $10,000 or practice freely with zero risk.',
  },
  {
    q: 'At what expense does the Company pay profit to the Client in case of successful trade?',
    a: 'Winning trades are settled from the platform liquidity pool based on the locked-in payout rate displayed on each asset pair before order placement.',
  },
];

const CREATE_REQUEST_FAQS_RIGHT: FaqItem[] = [
  {
    q: 'Can I close my account? How to do it?',
    a: 'Yes, you can request account closure in Account -> Delete Account or by submitting a ticket under "Other issue" below. Please ensure your balance is withdrawn first.',
  },
  {
    q: 'What is the expiration period of a trade?',
    a: 'The expiration period is the exact duration or clock time when your active trade settles. You can choose presets from 1 minute to 4 hours or switch to timer mode starting from 5 seconds.',
  },
  {
    q: 'What is a trading platform and why is it needed?',
    a: 'A trading platform connects you to live price quotes, real-time candlestick charting tools, drawing instruments, and instant order execution directly in your browser.',
  },
  {
    q: 'What are the possible results of the placed trades?',
    a: 'If your price forecast is correct at expiration, you receive your investment plus up to 95% profit. If the closing price equals the entry price, your stake is refunded.',
  },
  {
    q: 'Is the download of the program to a computer or smartphone required?',
    a: 'No download is required. The platform runs smoothly as a responsive web app on both desktop browsers and mobile phones.',
  },
  {
    q: 'In what currency is my account opened? Can I change the currency of my account?',
    a: 'Accounts default to USD, and you can switch anytime to GBP, BRL, IDR, MYR, INR, or BDT using the Currency CHANGE Exchange Form inside your Account menu.',
  },
  {
    q: 'Is there a minimum amount that I can deposit to my account at registration?',
    a: 'You can start trading on Live Account with deposits starting from just $10 (or equivalent in your selected account currency).',
  },
];

interface FaqCategoryMeta {
  id: FaqCategoryId;
  label: string;
  countLabel: string;
  icon: string;
  iconDarkByDefault?: boolean;
  items: FaqItem[];
}

const FAQ_CATEGORIES: FaqCategoryMeta[] = [
  {
    id: 'platform',
    label: 'Trading Platform',
    countLabel: '11 questions',
    icon: '/assets/icons/support/faq_cat_platform.png',
    iconDarkByDefault: true,
    items: [
      CREATE_REQUEST_FAQS_LEFT[0],
      CREATE_REQUEST_FAQS_RIGHT[1],
      CREATE_REQUEST_FAQS_LEFT[2],
      CREATE_REQUEST_FAQS_RIGHT[3],
      CREATE_REQUEST_FAQS_LEFT[4],
      {
        q: 'What determines profit size?',
        a: 'Profit size depends on your investment amount and the live payout percentage shown next to the selected trading pair.',
      },
      CREATE_REQUEST_FAQS_LEFT[1],
      CREATE_REQUEST_FAQS_RIGHT[2],
      CREATE_REQUEST_FAQS_LEFT[3],
      CREATE_REQUEST_FAQS_RIGHT[4],
      CREATE_REQUEST_FAQS_LEFT[5],
    ],
  },
  {
    id: 'account',
    label: 'My account',
    countLabel: '4 questions',
    icon: '/assets/icons/support/faq_cat_account.png',
    items: [
      CREATE_REQUEST_FAQS_RIGHT[0],
      CREATE_REQUEST_FAQS_RIGHT[5],
      {
        q: 'How do I enable 2-Factor Authentication (2FA)?',
        a: 'Go to My account and enable the Two-step verification toggles under Security for both login and withdrawals.',
      },
      {
        q: 'How can I hide my account balance on screen?',
        a: 'Open the top balance dropdown and click the Eye toggle inside your account card to mask or reveal your balance.',
      },
    ],
  },
  {
    id: 'verification',
    label: 'Verification',
    countLabel: '5 questions',
    icon: '/assets/icons/support/faq_cat_verification.png',
    items: [
      {
        q: 'Why is account verification required?',
        a: 'Verification protects your account security, prevents unauthorized access, and ensures fast and smooth withdrawals.',
      },
      {
        q: 'Which documents are accepted for identity verification?',
        a: 'You may upload a valid Passport, National ID Card, or Driver License showing your full name and date of birth clearly.',
      },
      {
        q: 'How long does document verification take?',
        a: 'Most verification checks are completed within 15 minutes to 24 hours after submitting clear, uncropped photos.',
      },
      {
        q: 'What file formats are supported for document upload?',
        a: 'We accept JPG, JPEG, PNG, PDF, HEIC, and HEIF files up to 2 MB per file.',
      },
      {
        q: 'Can I update my personal identity details after saving?',
        a: 'Before verification is finalized, you can submit a Verification request here if any detail needs correction by support.',
      },
    ],
  },
  {
    id: 'payment',
    label: 'Payment',
    countLabel: '4 questions',
    icon: '/assets/icons/support/faq_cat_payment.png',
    items: [
      CREATE_REQUEST_FAQS_RIGHT[6],
      {
        q: 'Which payment methods are supported for deposits?',
        a: 'You can deposit via Bank Cards, E-Wallets, Crypto (USDT / BTC / Binance Pay), and local instant banking methods.',
      },
      {
        q: 'Are there any deposit fees?',
        a: 'Zero commission is charged on deposits. Currency conversion inside the platform uses standard exchange rates.',
      },
      {
        q: 'How do I apply a deposit bonus promo code?',
        a: 'Select a Deposit Bonus promo card from the Market section or enter your promo code inside the Deposit screen before confirming.',
      },
    ],
  },
  {
    id: 'payouts',
    label: 'Payouts',
    countLabel: '5 questions',
    icon: '/assets/icons/support/faq_cat_payouts.png',
    items: [
      {
        q: 'What is the minimum withdrawal amount?',
        a: 'The minimum withdrawal amount is $10 (or equivalent in your account currency).',
      },
      {
        q: 'How long do withdrawals take to process?',
        a: 'E-wallet and crypto withdrawals are typically processed within 1–3 hours; bank cards may take 1–3 business days depending on your bank.',
      },
      {
        q: 'Do I need to withdraw to the same method used for deposit?',
        a: 'Yes, for security and compliance, withdrawals are processed back to the same payment method used to fund the account.',
      },
      {
        q: 'What happens to my bonus when I withdraw?',
        a: 'Active deposit bonus requirements are displayed under Market -> Deposit Bonus. You can cancel an uncompleted bonus anytime before withdrawing.',
      },
      {
        q: 'Can I set a Daily Stop-Loss Limit on Live Account?',
        a: 'Yes, click SET LIMIT next to Live Account in the balance dropdown to enforce an automatic daily trading loss cap.',
      },
    ],
  },
  {
    id: 'tournaments',
    label: 'Tournaments',
    countLabel: '5 questions',
    icon: '/assets/icons/support/faq_cat_tournaments.png',
    items: [
      {
        q: 'How do tournaments work?',
        a: 'Each tournament gives all participants an equal tournament balance to compete for the highest closing balance before the countdown ends.',
      },
      {
        q: 'Can I enter free tournaments?',
        a: 'Yes, several recurring battles feature free or low-cost entry fees with real cash prize pools.',
      },
      {
        q: 'How is the prize pool distributed?',
        a: 'Prize money is distributed among top-ranked leaderboard finishers and credited directly to their Live Account.',
      },
      {
        q: 'Can I rebuy if my tournament balance drops?',
        a: 'Most tournaments support optional rebuys during the active event window as shown in tournament Details.',
      },
      {
        q: 'Do tournament trades affect my Live or Demo balance?',
        a: 'No, tournament competitions use a separate isolated tournament account balance.',
      },
    ],
  },
];

const SUBJECT_META: Record<SupportSubject, SupportTicketSubjectType> = {
  Verification: 'verification',
  'Deposit / Withdrawal': 'deposit_withdrawal',
  'Other issue': 'other',
};

const DEPOSIT_ISSUE_TEXT =
  'Funds have been debited from the card/wallet account, but not credited to the trading balance';
const WITHDRAWAL_ISSUE_TEXT =
  'Withdrawal request has been processed, but the payment is not received';

function formatShortDateTime(ms: number): string {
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
  return d.toLocaleDateString([], { day: '2-digit', month: 'short' });
}

function formatTxDate(tx: FinancialTransactionRecord): string {
  if (tx.dateStr) return tx.dateStr;
  if (!tx.createdAtMs) return '';
  const d = new Date(tx.createdAtMs);
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}.${d.getFullYear()}`;
}

function statusPillClasses(status: SupportTicketRecord['status']): string {
  if (status === 'answered') {
    return 'bg-[#0FAF59]/18 text-[#2CE07F] border border-[#0FAF59]/35';
  }
  if (status === 'closed') {
    return 'bg-[#3A4052] text-[#9AA2B8] border border-[#495167]';
  }
  return 'bg-[#F5A623]/18 text-[#FFC470] border border-[#F5A623]/35';
}

function statusLabel(status: SupportTicketRecord['status']): string {
  if (status === 'answered') return 'Answered';
  if (status === 'closed') return 'Closed';
  return 'Open';
}

export const SupportPage: React.FC<SupportPageProps> = ({
  accountUid = '',
  userName = 'Trader',
  currencySymbol = '$',
  financialTransactions = [],
  authUid = null,
}) => {
  const effectiveUid = authUid || auth.currentUser?.uid || null;
  const isVerifiedAuth = Boolean(effectiveUid && auth.currentUser?.emailVerified);

  const [activeTab, setActiveTab] = useState<SupportTopTab>('my-requests');
  const [topMenuOpen, setTopMenuOpen] = useState(false);
  const topMenuRef = useRef<HTMLDivElement>(null);

  // FAQ state
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);
  const [selectedFaqCat, setSelectedFaqCat] = useState<FaqCategoryId>('platform');
  const [faqCatDropdownOpen, setFaqCatDropdownOpen] = useState(false);
  const faqCatRef = useRef<HTMLDivElement>(null);

  // Live Firestore tickets
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [ticketMessages, setTicketMessages] = useState<SupportTicketMessageRecord[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);

  // Create request composer state
  const [selectedSubject, setSelectedSubject] = useState<SupportSubject | null>(null);
  const [depWdIssue, setDepWdIssue] = useState<DepositWithdrawalIssue | null>(null);
  const [selectedTxId, setSelectedTxId] = useState<string>('');
  const [txDropdownOpen, setTxDropdownOpen] = useState(false);
  const txDropdownRef = useRef<HTMLDivElement>(null);
  const [messageText, setMessageText] = useState('');
  const [messageTouched, setMessageTouched] = useState(false);
  const [attachments, setAttachments] = useState<CompressedAttachmentItem[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);

  // Thread reply state
  const [replyDraft, setReplyDraft] = useState('');
  const [replyAttachments, setReplyAttachments] = useState<CompressedAttachmentItem[]>([]);
  const [sendingReply, setSendingReply] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replyFileInputRef = useRef<HTMLInputElement | null>(null);
  const subjectSectionRef = useRef<HTMLDivElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Close floating dropdowns on outside click
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (topMenuOpen && topMenuRef.current && !topMenuRef.current.contains(target)) {
        setTopMenuOpen(false);
      }
      if (faqCatDropdownOpen && faqCatRef.current && !faqCatRef.current.contains(target)) {
        setFaqCatDropdownOpen(false);
      }
      if (txDropdownOpen && txDropdownRef.current && !txDropdownRef.current.contains(target)) {
        setTxDropdownOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [topMenuOpen, faqCatDropdownOpen, txDropdownOpen]);

  // Subscribe to current user's live Firestore support tickets
  useEffect(() => {
    if (!effectiveUid || !isVerifiedAuth) {
      setTickets([]);
      return;
    }
    setLoadingTickets(true);
    const unsub = subscribeMySupportTickets(
      effectiveUid,
      (list) => {
        setTickets(list);
        setLoadingTickets(false);
      },
      () => setLoadingTickets(false)
    );
    return () => unsub();
  }, [effectiveUid, isVerifiedAuth]);

  // Subscribe to selected ticket messages & mark read
  useEffect(() => {
    if (!selectedTicketId || !isVerifiedAuth) {
      setTicketMessages([]);
      return;
    }
    setLoadingMsgs(true);
    const unsub = subscribeSupportTicketMessages(
      selectedTicketId,
      (msgs) => {
        setTicketMessages(msgs);
        setLoadingMsgs(false);
      },
      () => setLoadingMsgs(false)
    );
    void markSupportTicketReadByUser(selectedTicketId);
    return () => unsub();
  }, [selectedTicketId, isVerifiedAuth]);

  useEffect(() => {
    if (selectedTicketId && ticketMessages.length > 0) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [selectedTicketId, ticketMessages.length]);

  const selectedTicket = useMemo(
    () => tickets.find((t) => t.ticketId === selectedTicketId) ?? null,
    [tickets, selectedTicketId]
  );

  const totalUnread = useMemo(
    () => tickets.reduce((acc, tk) => acc + (tk.unreadByUser > 0 ? 1 : 0), 0),
    [tickets]
  );

  const relevantTransactions = useMemo(() => {
    if (depWdIssue === 'withdrawal_missing') {
      return financialTransactions.filter((t) => t.type === 'withdrawal').slice(0, 20);
    }
    if (depWdIssue === 'deposit_missing') {
      return financialTransactions.filter((t) => t.type === 'deposit').slice(0, 20);
    }
    return [];
  }, [financialTransactions, depWdIssue]);

  const selectedTx = useMemo(
    () => relevantTransactions.find((t) => t.id === selectedTxId) ?? null,
    [relevantTransactions, selectedTxId]
  );

  const tabOptions: Array<{ id: SupportTopTab; label: string }> = [
    { id: 'my-requests', label: 'My requests' },
    { id: 'create-request', label: 'Create request' },
    { id: 'faq', label: 'FAQ' },
  ];
  const activeTabMeta = tabOptions.find((t) => t.id === activeTab) ?? tabOptions[0];
  const otherTabs = tabOptions.filter((t) => t.id !== activeTab);

  const activeCategoryObj =
    FAQ_CATEGORIES.find((c) => c.id === selectedFaqCat) ?? FAQ_CATEGORIES[0];
  const catHalf = Math.ceil(activeCategoryObj.items.length / 2);
  const catLeft = activeCategoryObj.items.slice(0, catHalf);
  const catRight = activeCategoryObj.items.slice(catHalf);

  const handleCompressFiles = async (
    files: FileList | null,
    target: 'composer' | 'reply'
  ) => {
    if (!files || files.length === 0) return;
    setErrorMsg(null);
    const current = target === 'composer' ? attachments : replyAttachments;
    const room = Math.max(0, 3 - current.length);
    if (room === 0) {
      setErrorMsg('You can attach up to 3 image previews per message.');
      return;
    }
    setCompressing(true);
    const nextItems: CompressedAttachmentItem[] = [];
    for (let i = 0; i < files.length && nextItems.length < room; i += 1) {
      const f = files[i];
      if (!f.type.startsWith('image/')) {
        setErrorMsg('Please attach image screenshots (JPG, PNG, WEBP).');
        continue;
      }
      const compressed = await compressSupportAttachment(f);
      if (compressed) {
        nextItems.push(compressed);
      } else {
        setErrorMsg(`Could not compress "${f.name}". Try a smaller image.`);
      }
    }
    if (nextItems.length > 0) {
      if (target === 'composer') {
        setAttachments((prev) => [...prev, ...nextItems].slice(0, 3));
      } else {
        setReplyAttachments((prev) => [...prev, ...nextItems].slice(0, 3));
      }
    }
    setCompressing(false);
  };

  const resetComposer = () => {
    setSelectedSubject(null);
    setDepWdIssue(null);
    setSelectedTxId('');
    setTxDropdownOpen(false);
    setMessageText('');
    setMessageTouched(false);
    setAttachments([]);
    setErrorMsg(null);
  };

  const handleSendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubject) return;
    setMessageTouched(true);
    setErrorMsg(null);
    setSuccessBanner(null);

    if (!messageText.trim() && attachments.length === 0) {
      return;
    }
    if (!isVerifiedAuth) {
      setErrorMsg('Please sign in with your Google account to send a support request.');
      return;
    }

    const subIssue =
      selectedSubject === 'Deposit / Withdrawal'
        ? depWdIssue === 'deposit_missing'
          ? DEPOSIT_ISSUE_TEXT
          : depWdIssue === 'withdrawal_missing'
          ? WITHDRAWAL_ISSUE_TEXT
          : ''
        : '';

    const txSummary = selectedTx
      ? `${formatTxDate(selectedTx)} • ${selectedTx.method} • ${
          selectedTx.type === 'deposit' ? '+' : '-'
        }${selectedTx.amount.toFixed(2)}${currencySymbol}`
      : '';

    setSubmitting(true);
    try {
      const ticketId = await createSupportTicket({
        accountUid,
        userName,
        subjectType: SUBJECT_META[selectedSubject],
        subjectLabel: selectedSubject,
        subIssue,
        transactionId: selectedTx ? `#${selectedTx.id}` : '',
        transactionSummary: txSummary,
        text: messageText.trim(),
        attachments,
      });
      resetComposer();
      setSuccessBanner(`Request #${ticketId} submitted!`);
      setSelectedTicketId(ticketId);
      setActiveTab('my-requests');
    } catch {
      setErrorMsg('Failed to send your request. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || (!replyDraft.trim() && replyAttachments.length === 0)) return;
    setSendingReply(true);
    setErrorMsg(null);
    try {
      await sendSupportTicketUserReply({
        ticketId: selectedTicket.ticketId,
        userName,
        text: replyDraft.trim(),
        attachments: replyAttachments,
      });
      setReplyDraft('');
      setReplyAttachments([]);
    } catch {
      setErrorMsg('Could not send reply. Please try again.');
    } finally {
      setSendingReply(false);
    }
  };

  const scrollToSubjects = () => {
    setActiveTab('create-request');
    setTimeout(() => {
      subjectSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const renderAccordionItem = (item: FaqItem) => {
    const isOpen = expandedQuestion === item.q;
    return (
      <div key={item.q} className="w-full">
        <button
          type="button"
          onClick={() => setExpandedQuestion(isOpen ? null : item.q)}
          className="w-full flex items-start gap-3 text-left py-2.5 group cursor-pointer"
        >
          <ChevronDown
            className={`w-[16px] h-[16px] text-[#C8CEDE] shrink-0 mt-[3px] stroke-[2.4] transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#0095FF]' : 'group-hover:text-white'
            }`}
          />
          <span
            className={`text-[15px] md:text-[13.5px] font-bold leading-[1.35] transition-colors ${
              isOpen ? 'text-[#0095FF]' : 'text-white group-hover:text-[#E5E9F5]'
            }`}
          >
            {item.q}
          </span>
        </button>
        {isOpen && (
          <div className="pl-[28px] pr-2 pb-3 pt-0.5 text-[13.5px] md:text-[12.5px] text-[#98A1BC] leading-relaxed">
            {item.a}
          </div>
        )}
      </div>
    );
  };

  const showFormBody =
    selectedSubject === 'Verification' ||
    selectedSubject === 'Other issue' ||
    (selectedSubject === 'Deposit / Withdrawal' && depWdIssue !== null);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#1C1F2D] text-white overflow-y-auto dark-scroll select-none">
      {/* Top Bar: Mobile Overlay Dropdown (< md) & Desktop Pill Bar (>= md) */}
      <div className="px-[20px] md:px-7 pt-[16px] md:pt-5 pb-2 shrink-0">
        {/* Mobile Overlay Dropdown matching uploaded iPhone 16 screenshots */}
        <div ref={topMenuRef} className="relative md:hidden w-full z-40">
          <button
            type="button"
            onClick={() => setTopMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={topMenuOpen}
            className="w-full h-[50px] px-4 rounded-[6px] bg-[#3E4357] hover:bg-[#464C62] text-white text-[15.5px] font-bold flex items-center justify-between transition-colors cursor-pointer"
          >
            <span className="flex items-center gap-2">
              <span>{activeTabMeta.label}</span>
              {activeTab === 'my-requests' && totalUnread > 0 && (
                <span className="min-w-[19px] h-[19px] px-1 rounded-full bg-[#0095FF] text-white text-[10.5px] font-bold flex items-center justify-center leading-none tabular-nums">
                  {totalUnread}
                </span>
              )}
            </span>
            <ChevronDown
              className={`w-[18px] h-[18px] text-[#DCE2F0] stroke-[2.2] shrink-0 transition-transform duration-200 ${
                topMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          <div
            className="mob-subnav-overlay"
            data-open={topMenuOpen ? 'true' : 'false'}
            aria-hidden={!topMenuOpen}
          >
            <div
              role="menu"
              className="rounded-[6px] bg-[#2C3042] border border-[#383E53] overflow-hidden divide-y divide-[#383E53] shadow-[0_14px_34px_rgba(0,0,0,0.62)]"
            >
              {otherTabs.map((tab, idx) => (
                <button
                  key={tab.id}
                  type="button"
                  role="menuitem"
                  tabIndex={topMenuOpen ? 0 : -1}
                  style={{ animationDelay: `${idx * 22}ms` }}
                  onClick={() => {
                    setTopMenuOpen(false);
                    setActiveTab(tab.id);
                    setSelectedTicketId(null);
                  }}
                  className="mob-subnav-item-fade w-full h-[46px] px-4 text-left text-[15px] font-bold text-white hover:bg-[#353B4F] flex items-center justify-between transition-colors cursor-pointer"
                >
                  <span>{tab.label}</span>
                  {tab.id === 'my-requests' && totalUnread > 0 && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0095FF] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                      {totalUnread}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Desktop Pill Tab Bar */}
        <div className="hidden md:inline-flex items-center bg-[#232736] p-1 rounded-[6px] gap-1">
          {tabOptions.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedTicketId(null);
              }}
              className={`h-[34px] px-4 rounded-[5px] text-[13px] font-bold transition-colors flex items-center gap-2 cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#353B4E] text-white shadow-sm'
                  : 'text-[#C8CEDE] hover:text-white'
              }`}
            >
              <span>{tab.label}</span>
              {tab.id === 'my-requests' && tickets.length > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0095FF] text-white text-[10px] font-bold flex items-center justify-center leading-none tabular-nums">
                  {tickets.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ================================================================= */}
      {/* TAB 1: MY REQUESTS                                                */}
      {/* ================================================================= */}
      {activeTab === 'my-requests' && (
        <div className="flex-1 flex flex-col px-[20px] md:px-7 pb-10">
          {selectedTicket ? (
            /* Live Ticket Thread View */
            <div className="w-full max-w-[820px] mx-auto pt-4 flex flex-col flex-1 min-h-0">
              <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#2C3246]">
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTicketId(null)}
                    aria-label="Back to requests"
                    className="mt-0.5 w-[30px] h-[30px] rounded-full bg-[#2B3042] hover:bg-[#383F55] flex items-center justify-center text-[#D6DCEB] cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[15px] font-bold text-white truncate">
                        {selectedTicket.subjectLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold ${statusPillClasses(
                          selectedTicket.status
                        )}`}
                      >
                        {statusLabel(selectedTicket.status)}
                      </span>
                    </div>
                    <div className="text-[11.5px] text-[#8E96B0] mt-0.5 tabular-nums">
                      #{selectedTicket.ticketId}
                      {selectedTicket.transactionId ? ` • ${selectedTicket.transactionId}` : ''}
                    </div>
                    {selectedTicket.subIssue && (
                      <div className="text-[11.5px] text-[#B7C0D8] mt-1 leading-snug">
                        {selectedTicket.subIssue}
                      </div>
                    )}
                    {selectedTicket.transactionSummary && (
                      <div className="text-[11.5px] text-[#2CE07F] font-medium mt-0.5">
                        {selectedTicket.transactionSummary}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {successBanner && (
                <div className="mt-3 p-3 rounded-[6px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 flex items-center gap-2 text-[12.5px] text-[#2CE07F] font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successBanner}</span>
                </div>
              )}

              {/* Messages */}
              <div className="flex-1 overflow-y-auto dark-scroll py-4 flex flex-col gap-3 min-h-[220px]">
                {loadingMsgs ? (
                  <div className="flex items-center justify-center py-10 text-[#8E96B0] gap-2 text-[13px]">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Loading messages...</span>
                  </div>
                ) : ticketMessages.length === 0 ? (
                  <div className="text-center text-[13px] text-[#7D859F] py-8">
                    No messages yet.
                  </div>
                ) : (
                  ticketMessages.map((msg) => {
                    const isAdmin = msg.senderRole === 'admin';
                    return (
                      <div
                        key={msg.messageId}
                        className={`flex flex-col max-w-[88%] ${
                          isAdmin ? 'self-start' : 'self-end'
                        }`}
                      >
                        <div
                          className={`rounded-[10px] px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                            isAdmin
                              ? 'bg-[#25304A] border border-[#344A72] text-[#EDF2FF]'
                              : 'bg-[#0085FC]/22 border border-[#0085FC]/45 text-white'
                          }`}
                        >
                          <div className="text-[10.5px] font-bold mb-1 flex items-center gap-2 text-[#9EB2D6]">
                            <span>{isAdmin ? 'Support Team' : 'You'}</span>
                            <span className="font-normal opacity-75">
                              {formatShortDateTime(msg.createdAtMs)}
                            </span>
                          </div>
                          {msg.text && <p className="whitespace-pre-wrap break-words">{msg.text}</p>}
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
                                    className="w-[96px] h-[72px] object-cover block"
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

              {/* Follow-up reply composer */}
              <form
                onSubmit={handleSendFollowUp}
                className="pt-3 border-t border-[#2C3246] flex flex-col gap-2"
              >
                {replyAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {replyAttachments.map((att, idx) => (
                      <div key={`${att.name}-${idx}`} className="relative">
                        <img
                          src={att.dataUrl}
                          alt={att.name}
                          className="w-[56px] h-[56px] rounded-[6px] object-cover border border-[#3E455C]"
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
                {errorMsg && (
                  <div className="text-[12px] text-[#EC5543] font-medium">{errorMsg}</div>
                )}
                <div className="flex items-center gap-2">
                  <input
                    ref={replyFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={(e) => {
                      void handleCompressFiles(e.target.files, 'reply');
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => replyFileInputRef.current?.click()}
                    disabled={compressing || replyAttachments.length >= 3}
                    title="Attach image"
                    className="h-[44px] w-[44px] rounded-[6px] bg-[#2C3142] hover:bg-[#363C50] text-[#C8CEDE] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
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
                    placeholder="Write a reply to support..."
                    className="flex-1 h-[44px] px-3.5 rounded-[6px] bg-[#252A3A] border border-[#3B4258] text-[14px] text-white placeholder-[#6E7690] focus:outline-none focus:border-[#0095FF]"
                  />
                  <button
                    type="submit"
                    disabled={
                      sendingReply || (!replyDraft.trim() && replyAttachments.length === 0)
                    }
                    className="h-[44px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#12C264] disabled:opacity-50 text-white text-[13.5px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {sendingReply ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span className="hidden sm:inline">Send</span>
                  </button>
                </div>
              </form>
            </div>
          ) : loadingTickets ? (
            <div className="flex-1 flex items-center justify-center text-[#8E96B0] gap-2 text-[14px] py-16">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Loading your requests...</span>
            </div>
          ) : tickets.length === 0 ? (
            /* Exact empty state matching uploaded iPhone 16 screenshots 7 & 8 */
            <div className="flex-1 flex flex-col items-center justify-center text-center py-20 px-4">
              <img
                src="/assets/icons/support/sup_red_q.png"
                alt="No requests"
                className="w-[46px] h-[46px] object-contain mb-5"
              />
              <h2 className="text-[22px] md:text-[20px] font-bold text-white leading-[1.25] mb-3">
                You don&apos;t have any opened requests
              </h2>
              <p className="text-[15px] md:text-[13.5px] text-[#7D859F] max-w-[310px] leading-[1.45] mb-6">
                If you have any questions, you might find answers in the our FAQ Section
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('create-request');
                  setSuccessBanner(null);
                }}
                className="h-[46px] px-7 rounded-[6px] bg-[#363B4D] hover:bg-[#41475D] active:scale-[0.99] text-white text-[15px] font-bold transition-all cursor-pointer"
              >
                Create request
              </button>
            </div>
          ) : (
            /* Ticket List */
            <div className="w-full max-w-[820px] mx-auto pt-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#2A2F42]">
                <h2 className="text-[17px] font-bold text-white">
                  My requests ({tickets.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('create-request');
                    setSuccessBanner(null);
                  }}
                  className="h-[36px] px-4 rounded-[6px] bg-[#0FAF59] hover:bg-[#12C264] text-white text-[13px] font-bold cursor-pointer"
                >
                  + Create request
                </button>
              </div>
              {tickets.map((tk) => (
                <button
                  key={tk.ticketId}
                  type="button"
                  onClick={() => {
                    setSelectedTicketId(tk.ticketId);
                    setSuccessBanner(null);
                  }}
                  className="w-full rounded-[8px] bg-[#242938] hover:bg-[#2B3144] border border-[#32394E] p-3.5 text-left transition-colors cursor-pointer flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[14px] font-bold text-white truncate">
                        {tk.subjectLabel}
                      </span>
                      {tk.unreadByUser > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0095FF] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                          {tk.unreadByUser}
                        </span>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold shrink-0 ${statusPillClasses(
                        tk.status
                      )}`}
                    >
                      {statusLabel(tk.status)}
                    </span>
                  </div>
                  {tk.transactionId && (
                    <div className="text-[11.5px] text-[#2CE07F] font-medium truncate">
                      {tk.transactionId} {tk.transactionSummary ? `• ${tk.transactionSummary}` : ''}
                    </div>
                  )}
                  <div className="flex items-center justify-between gap-3 text-[12.5px] text-[#9EA6BC]">
                    <span className="truncate">
                      {tk.lastMessageSenderRole === 'admin' ? 'Support: ' : 'You: '}
                      {tk.lastMessageText}
                    </span>
                    <span className="text-[11px] text-[#78809A] shrink-0 tabular-nums">
                      {formatShortDateTime(tk.lastMessageAtMs)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: CREATE REQUEST (Matching uploaded iPhone 16 screenshots)   */}
      {/* ================================================================= */}
      {activeTab === 'create-request' && (
        <div className="w-full max-w-[960px] mx-auto px-[20px] md:px-6 pt-5 md:pt-8 pb-14 flex flex-col items-center">
          <img
            src="/assets/icons/support/sup_red_q.png"
            alt="Support FAQ"
            className="w-[46px] h-[46px] md:w-[38px] md:h-[38px] object-contain mb-3.5"
          />
          <h1 className="w-full text-left md:text-center text-[21px] md:text-[20px] font-bold text-white mb-5 md:mb-7">
            Frequently Asked Questions
          </h1>

          {/* Expandable FAQ list */}
          <div className="w-full border-t border-b border-[#2E3447] py-4 md:py-7 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-1">
            <div className="flex flex-col gap-1">
              {CREATE_REQUEST_FAQS_LEFT.map(renderAccordionItem)}
            </div>
            <div className="flex flex-col gap-1">
              {CREATE_REQUEST_FAQS_RIGHT.map(renderAccordionItem)}
            </div>
          </div>

          {/* Contact customer support blue info card */}
          <div className="w-full md:w-auto mt-7 bg-[#1C2A43] rounded-[8px] px-4 py-3.5 flex items-center gap-3.5">
            <img
              src="/assets/icons/support/sup_contact_q.png"
              alt="Contact customer support"
              className="w-[38px] h-[38px] object-contain shrink-0"
            />
            <div className="text-left">
              <div className="text-[14px] md:text-[13px] font-medium text-[#E8ECF5] leading-snug">
                Didn&apos;t find an answer to your question?
              </div>
              <button
                type="button"
                onClick={scrollToSubjects}
                className="text-[14.5px] md:text-[13px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer mt-0.5"
              >
                Contact customer support
              </button>
            </div>
          </div>

          {/* Select subject — always visible cleanly underneath */}
          <div
            ref={subjectSectionRef}
            className="w-full max-w-[740px] mt-7 flex flex-col items-center scroll-mt-4"
          >
            <h2 className="text-[18px] md:text-[15.5px] font-bold text-white mb-4">
              Select subject
            </h2>

            {/* 3 Subject Buttons: stacked full-width on mobile, centered row on desktop */}
            <div className="w-full flex flex-col md:flex-row md:items-center md:justify-center gap-3 mb-5">
              {(['Verification', 'Deposit / Withdrawal', 'Other issue'] as SupportSubject[]).map(
                (subj) => {
                  const active = selectedSubject === subj;
                  return (
                    <button
                      key={subj}
                      type="button"
                      onClick={() => {
                        setSelectedSubject(subj);
                        setDepWdIssue(null);
                        setSelectedTxId('');
                        setTxDropdownOpen(false);
                        setErrorMsg(null);
                        setMessageTouched(false);
                      }}
                      className={`w-full md:w-auto h-[48px] md:h-[38px] px-5 rounded-[6px] text-[15px] md:text-[13px] font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#31384D] border border-[#0095FF] text-white'
                          : 'bg-[#292E3E] border border-transparent text-white hover:bg-[#33394D]'
                      }`}
                    >
                      {subj}
                    </button>
                  );
                }
              )}
            </div>

            {/* Active Subject Card matching Screenshots 1, 2, 3, 4 */}
            {selectedSubject && (
              <form
                onSubmit={handleSendRequest}
                className="w-full bg-[#272C3B] rounded-[12px] p-4 sm:p-6 relative mob-fade-pop"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[20px] md:text-[17px] font-bold text-white leading-tight">
                    {selectedSubject}
                  </h3>
                  <button
                    type="button"
                    onClick={resetComposer}
                    aria-label="Close request composer"
                    className="p-1 text-[#8E96AB] hover:text-white cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {/* Deposit / Withdrawal 2 radio options (matching Screenshot 3) */}
                {selectedSubject === 'Deposit / Withdrawal' && (
                  <div className="flex flex-col gap-3.5 mb-5">
                    {(
                      [
                        { id: 'deposit_missing' as const, label: DEPOSIT_ISSUE_TEXT },
                        { id: 'withdrawal_missing' as const, label: WITHDRAWAL_ISSUE_TEXT },
                      ]
                    ).map((opt) => {
                      const checked = depWdIssue === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            setDepWdIssue(opt.id);
                            setSelectedTxId('');
                            setTxDropdownOpen(false);
                          }}
                          className="w-full flex items-center gap-3 text-left cursor-pointer group"
                        >
                          <span
                            className={`w-[22px] h-[22px] rounded-full border-[1.8px] flex items-center justify-center shrink-0 transition-colors ${
                              checked
                                ? 'border-[#0095FF]'
                                : 'border-[#7E869E] group-hover:border-[#B6BED4]'
                            }`}
                          >
                            {checked && (
                              <span className="w-[10px] h-[10px] rounded-full bg-[#0095FF]" />
                            )}
                          </span>
                          <span className="text-[14.5px] text-[#DCE1EF] leading-[1.35]">
                            {opt.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {showFormBody && (
                  <div className="flex flex-col gap-4">
                    {/* Deposit ID / Withdrawal ID transaction selector (matching Screenshot 2) */}
                    {selectedSubject === 'Deposit / Withdrawal' && depWdIssue && (
                      <div ref={txDropdownRef} className="relative pt-[8px]">
                        <span className="absolute left-3 top-0 px-1.5 bg-[#272C3B] text-[12px] text-[#8E96B0] leading-none z-10 pointer-events-none">
                          {depWdIssue === 'withdrawal_missing' ? 'Withdrawal ID' : 'Deposit ID'}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTxDropdownOpen((v) => !v)}
                          className={`w-full min-h-[48px] px-3.5 py-2 rounded-[6px] border text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                            txDropdownOpen ? 'border-[#0095FF]' : 'border-[#4D546B]'
                          }`}
                        >
                          {selectedTx ? (
                            <span className="text-[14px] text-white truncate">
                              #{selectedTx.id} • {selectedTx.method} •{' '}
                              <span className="text-[#0FAF59] font-semibold">
                                {selectedTx.type === 'deposit' ? '+' : '-'}
                                {selectedTx.amount.toFixed(2)}
                                {currencySymbol}
                              </span>
                            </span>
                          ) : (
                            <span className="text-[14.5px] text-[#8E96B0]">Select transaction</span>
                          )}
                          <ChevronDown
                            className={`w-4 h-4 text-[#C8CEDE] shrink-0 transition-transform ${
                              txDropdownOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {txDropdownOpen && (
                          <div className="absolute left-0 right-0 bottom-[calc(100%+6px)] max-h-[260px] overflow-y-auto dark-scroll rounded-[8px] bg-[#3E4354] border border-[#51586E] shadow-[0_14px_34px_rgba(0,0,0,0.6)] z-50 divide-y divide-[#4E556B]">
                            {relevantTransactions.length === 0 ? (
                              <div className="px-4 py-4 text-[13.5px] text-[#C8CEDE]">
                                No{' '}
                                {depWdIssue === 'withdrawal_missing' ? 'withdrawals' : 'deposits'}{' '}
                                found yet. You can describe the ID in your message below.
                              </div>
                            ) : (
                              relevantTransactions.map((tx) => (
                                <button
                                  key={tx.id}
                                  type="button"
                                  onClick={() => {
                                    setSelectedTxId(tx.id);
                                    setTxDropdownOpen(false);
                                  }}
                                  className="w-full px-4 py-3 text-left hover:bg-[#494F64] transition-colors cursor-pointer"
                                >
                                  <div className="text-[14.5px] font-medium text-white tabular-nums">
                                    #{tx.id}
                                  </div>
                                  <div className="text-[13px] text-[#DCE1EE] mt-0.5 tabular-nums">
                                    {formatTxDate(tx)}
                                  </div>
                                  <div className="text-[13px] text-[#DCE1EE] mt-0.5">
                                    {tx.method}
                                  </div>
                                  <div
                                    className={`text-[13.5px] font-semibold mt-0.5 tabular-nums ${
                                      tx.type === 'deposit' ? 'text-[#2CE07F]' : 'text-[#FFC470]'
                                    }`}
                                  >
                                    {tx.type === 'deposit' ? '+' : '-'}
                                    {tx.amount.toFixed(2)}
                                    {currencySymbol}
                                  </div>
                                </button>
                              ))
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Message Outlined Textarea */}
                    <div>
                      <div
                        className={`relative border rounded-[6px] transition-colors ${
                          messageTouched && !messageText.trim()
                            ? 'border-[#7E869E]'
                            : 'border-[#545C73] focus-within:border-[#0095FF]'
                        }`}
                      >
                        <span
                          className={`absolute -top-[8px] left-3 px-1.5 bg-[#272C3B] text-[12px] font-medium leading-none ${
                            messageTouched && !messageText.trim()
                              ? 'text-[#EC5543]'
                              : 'text-[#8E96B0]'
                          }`}
                        >
                          Message
                        </span>
                        <textarea
                          rows={3}
                          value={messageText}
                          onChange={(e) => {
                            setMessageText(e.target.value);
                            if (!messageTouched) setMessageTouched(true);
                          }}
                          placeholder="Your message..."
                          className="w-full bg-transparent px-3.5 pt-3.5 pb-2.5 text-[15px] md:text-[13.5px] text-white placeholder-[#5D6580] focus:outline-none resize-y min-h-[88px]"
                        />
                      </div>
                      {(!messageText.trim() || messageTouched) && !messageText.trim() && (
                        <div className="text-[12px] text-[#EC5543] mt-1.5">Required</div>
                      )}
                    </div>

                    {/* Dashed Blue Attachments Dropzone (matching Screenshot 4) */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      accept="image/*"
                      onChange={(e) => {
                        void handleCompressFiles(e.target.files, 'composer');
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        void handleCompressFiles(e.dataTransfer.files, 'composer');
                      }}
                      className={`w-full rounded-[6px] border border-dashed py-5 px-4 text-center cursor-pointer transition-colors ${
                        isDragging
                          ? 'border-[#3DB1FF] bg-[#1F3557]/75'
                          : 'border-[#1E6CD4] bg-[#1C2D4A]/80 hover:bg-[#213558]'
                      }`}
                    >
                      <div className="text-[14.5px] font-bold text-white mb-1 flex items-center justify-center gap-2">
                        {compressing ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin text-[#3DB1FF]" />
                            <span>Compressing...</span>
                          </>
                        ) : (
                          <span>Attachments</span>
                        )}
                      </div>
                      <div className="text-[12.5px] text-[#E6ECF8]">Click or Drop files here</div>
                      <div className="text-[11.5px] text-[#B7C2D8] mt-0.5 leading-snug">
                        Formats: jpg, jpeg, png, webp • Max: 3 images
                      </div>
                    </div>

                    {attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2.5">
                        {attachments.map((file, idx) => (
                          <div
                            key={`${file.name}-${idx}`}
                            className="relative rounded-[6px] border border-[#3C445D] bg-[#1C202E] p-1"
                          >
                            <img
                              src={file.dataUrl}
                              alt={file.name}
                              className="w-[68px] h-[68px] object-cover rounded-[4px]"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setAttachments((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label="Remove attachment"
                              className="absolute -top-2 -right-2 w-[20px] h-[20px] rounded-full bg-[#EC5543] text-white flex items-center justify-center cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {errorMsg && (
                      <div className="p-2.5 rounded-[6px] bg-[#EC5543]/15 border border-[#EC5543]/40 text-[12.5px] text-[#FF9C93]">
                        {errorMsg}
                      </div>
                    )}

                    {/* Green Send request Button */}
                    <button
                      type="submit"
                      disabled={submitting || compressing}
                      className="w-full h-[48px] md:h-[42px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-60 text-white text-[15.5px] md:text-[13.5px] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                      <span>{submitting ? 'Sending...' : 'Send request'}</span>
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: FAQ (Mobile dropdown selector matching Screenshot 6)       */}
      {/* ================================================================= */}
      {activeTab === 'faq' && (
        <div className="w-full max-w-[960px] mx-auto px-[20px] md:px-6 pt-5 md:pt-8 pb-16 flex flex-col items-center">
          <h1 className="text-[22px] md:text-[20px] font-bold text-white text-center mb-5 md:mb-7">
            Frequently Asked Questions
          </h1>

          {/* Mobile Category Dropdown Card matching uploaded Screenshot 6 */}
          <div ref={faqCatRef} className="relative md:hidden w-full mb-5 z-30">
            <button
              type="button"
              onClick={() => setFaqCatDropdownOpen((v) => !v)}
              className="w-full rounded-[8px] border border-[#3C4256] bg-[#1F2433] px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="w-[34px] h-[34px] flex items-center justify-center shrink-0">
                  <ChevronsUpDown className="w-7 h-7 text-white stroke-[2.2]" />
                </span>
                <div className="text-left min-w-0">
                  <div className="text-[16.5px] font-bold text-white leading-tight truncate">
                    {activeCategoryObj.label}
                  </div>
                  <div className="text-[13px] text-[#7D859F] mt-0.5">
                    {activeCategoryObj.countLabel}
                  </div>
                </div>
              </div>
              <ChevronDown
                className={`w-4 h-4 text-[#DCE2F0] shrink-0 transition-transform duration-200 ${
                  faqCatDropdownOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <div
              className="mob-subnav-overlay"
              data-open={faqCatDropdownOpen ? 'true' : 'false'}
              aria-hidden={!faqCatDropdownOpen}
            >
              <div className="rounded-[8px] bg-[#2C3042] border border-[#383E53] overflow-hidden divide-y divide-[#383E53] shadow-[0_14px_34px_rgba(0,0,0,0.62)]">
                {FAQ_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedFaqCat(cat.id);
                      setExpandedQuestion(null);
                      setFaqCatDropdownOpen(false);
                    }}
                    className={`w-full px-4 py-3 text-left flex items-center justify-between cursor-pointer transition-colors ${
                      selectedFaqCat === cat.id
                        ? 'bg-[#383F55] text-white'
                        : 'text-[#DCE1EF] hover:bg-[#343A4E]'
                    }`}
                  >
                    <span className="text-[14.5px] font-bold">{cat.label}</span>
                    <span className="text-[12px] text-[#8E96B0]">{cat.countLabel}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Desktop 6 Category Cards Row */}
          <div className="hidden md:grid w-full grid-cols-3 lg:grid-cols-6 gap-3.5 mb-8">
            {FAQ_CATEGORIES.map((cat) => {
              const isSelected = selectedFaqCat === cat.id;
              const iconFilterClass = cat.iconDarkByDefault
                ? isSelected
                  ? ''
                  : 'brightness-0 invert'
                : isSelected
                ? 'brightness-0'
                : '';

              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setSelectedFaqCat(cat.id);
                    setExpandedQuestion(null);
                  }}
                  className={`h-[144px] rounded-[6px] p-4 flex flex-col justify-between items-start text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#1C1F2D] shadow-lg'
                      : 'bg-[#252A3C] hover:bg-[#2C3247] text-white'
                  }`}
                >
                  <img
                    src={cat.icon}
                    alt={cat.label}
                    className={`w-[28px] h-[28px] object-contain ${iconFilterClass}`}
                  />
                  <div>
                    <div
                      className={`text-[13.5px] font-bold leading-snug ${
                        isSelected ? 'text-[#1C1F2D]' : 'text-white'
                      }`}
                    >
                      {cat.label}
                    </div>
                    <div
                      className={`text-[12px] mt-1 ${
                        isSelected ? 'text-[#8E96B0]' : 'text-[#7A819C]'
                      }`}
                    >
                      {cat.countLabel}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Accordion List */}
          <div className="w-full border-t md:border-b border-[#2E3447] pt-3 md:py-7 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-1">
            <div className="flex flex-col gap-1">{catLeft.map(renderAccordionItem)}</div>
            <div className="flex flex-col gap-1">{catRight.map(renderAccordionItem)}</div>
          </div>

          {/* Contact Customer Support Box */}
          <div className="w-full md:w-auto mt-8 bg-[#1C2A43] rounded-[8px] px-4 py-3.5 flex items-center gap-3.5">
            <img
              src="/assets/icons/support/sup_contact_q.png"
              alt="Contact customer support"
              className="w-[36px] h-[36px] object-contain shrink-0"
            />
            <div className="text-left">
              <div className="text-[13.5px] font-medium text-[#E5E9F5] leading-snug">
                Didn&apos;t find an answer to your question?
              </div>
              <button
                type="button"
                onClick={scrollToSubjects}
                className="text-[13.5px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer mt-0.5"
              >
                Contact customer support
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Lightbox for Attachment Previews */}
      {lightboxSrc && (
        <div
          onClick={() => setLightboxSrc(null)}
          className="fixed inset-0 z-[120] bg-black/85 flex items-center justify-center p-4 cursor-pointer"
        >
          <button
            type="button"
            onClick={() => setLightboxSrc(null)}
            aria-label="Close image preview"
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
          <div className="hidden">
            <ImageIcon />
          </div>
        </div>
      )}
    </div>
  );
};
