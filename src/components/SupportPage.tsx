import React, { useState, useRef } from 'react';
import { ChevronDown, X, Paperclip, CheckCircle2, Send } from 'lucide-react';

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
  requests: DemoSupportRequest[];
  onCreateRequest: (req: DemoSupportRequest) => void;
  onAddReply: (requestId: string, text: string) => void;
}

type SupportTopTab = 'my-requests' | 'create-request' | 'faq';
type SupportSubject = 'Verification' | 'Deposit / Withdrawal' | 'Other issue';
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

const CREATE_REQUEST_FAQS_LEFT: FaqItem[] = [
  {
    q: 'What are digital options?',
    a: 'Digital options are a modern financial trading instrument where you forecast whether an asset price will move higher (Buy) or lower (Sell) by a selected expiration time, with a fixed payout percentage shown before entering the trade.',
  },
  {
    q: 'What are the varieties of digital options?',
    a: 'On QUOTEX PRO you can trade classic currency pairs, crypto pairs, commodities, and OTC weekend/evening pairs with expirations ranging from 5 seconds up to 4 hours.',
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
    a: 'Yes! Switch to the Demo Account anytime from the top-right balance dropdown. You can refill it back to $10,000 or set any custom demo balance with one click.',
  },
  {
    q: 'At what expense does the Company pay profit to the Client in case of successful trade?',
    a: 'QUOTEX PRO settles winning trades from the platform liquidity pool based on the locked-in payout rate displayed on each asset pair before order placement.',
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
    a: 'No download is required. QUOTEX PRO runs smoothly as a responsive web platform on both Windows desktop browsers and mobile devices.',
  },
  {
    q: 'In what currency is my account opened? Can I change the currency of my account?',
    a: 'Accounts default to USD, and you can switch anytime to GBP, BRL, IDR, MYR, INR, or BDT using the Currency CHANGE Exchange Form inside the top-right account menu.',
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
      CREATE_REQUEST_FAQS_LEFT[1],
      CREATE_REQUEST_FAQS_RIGHT[1],
      CREATE_REQUEST_FAQS_RIGHT[2],
      CREATE_REQUEST_FAQS_LEFT[2],
      CREATE_REQUEST_FAQS_LEFT[3],
      CREATE_REQUEST_FAQS_RIGHT[3],
      CREATE_REQUEST_FAQS_LEFT[4],
      CREATE_REQUEST_FAQS_RIGHT[4],
      {
        q: 'What determines profit size?',
        a: 'Profit size depends on your investment amount and the live payout percentage shown next to the selected trading pair.',
      },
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
        a: 'Go to Account in the left sidebar and enable the 2-Factor Authentication toggles under Security for both Login and Withdrawals.',
      },
      {
        q: 'How can I hide my account balance on screen?',
        a: 'Open the top-right balance dropdown and click the Eye toggle inside your account card to mask or reveal your balance.',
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
        a: 'Before verification is finalized, you can update First Name, Last Name, Date of Birth, and Address directly inside the Account page.',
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
        a: 'You can deposit via Bank Cards, E-Wallets, Crypto (USDT / BTC), and local instant banking methods.',
      },
      {
        q: 'Are there any deposit fees?',
        a: 'QUOTEX PRO charges 0% commission on deposits. Currency conversion inside the platform uses standard exchange rates.',
      },
      {
        q: 'How do I apply a deposit bonus promo code?',
        a: 'Select a Deposit Bonus promo card from the Market section or enter your promo code inside the Deposit modal before confirming.',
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
        a: 'Yes, click SET LIMIT next to Live Account in the header dropdown to enforce an automatic daily trading loss cap.',
      },
    ],
  },
  {
    id: 'tournaments',
    label: 'Tournaments',
    countLabel: '7 questions',
    icon: '/assets/icons/support/faq_cat_tournaments.png',
    items: [
      {
        q: 'How do QUOTEX PRO tournaments work?',
        a: 'Each tournament gives all participants an equal tournament balance to compete for the highest closing balance before the countdown ends.',
      },
      {
        q: 'What tournaments are currently active?',
        a: 'Right now Trader of the Year 2026 ($250,000), Wednesday Battle ($30,000), Friday Showdown ($40,000), and Weekend Sprint ($30,000) are open.',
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
      {
        q: 'Where can I view past tournament results?',
        a: 'Open the Tournaments section and switch to the Completed tab to review finished contests and prize winners.',
      },
    ],
  },
];

export const SupportPage: React.FC<SupportPageProps> = ({
  requests,
  onCreateRequest,
  onAddReply,
}) => {
  const [activeTab, setActiveTab] = useState<SupportTopTab>('create-request');
  const [expandedQuestion, setExpandedQuestion] = useState<string | null>(null);
  const [selectedFaqCat, setSelectedFaqCat] = useState<FaqCategoryId>('platform');

  // Contact Support Subject Composer
  const [composerVisible, setComposerVisible] = useState<boolean>(false);
  const [selectedSubject, setSelectedSubject] = useState<SupportSubject>('Other issue');
  const [messageText, setMessageText] = useState<string>('');
  const [attachments, setAttachments] = useState<DemoSupportAttachment[]>([]);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);

  // My requests expansion + reply
  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const composerRef = useRef<HTMLDivElement | null>(null);

  const openContactComposer = () => {
    setActiveTab('create-request');
    setComposerVisible(true);
    setSubmitBanner(null);
    setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  };

  const handleFilesSelected = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const incoming: DemoSupportAttachment[] = [];
    for (let i = 0; i < files.length; i += 1) {
      const f = files[i];
      if (attachments.length + incoming.length >= 10) break;
      const kb = Math.max(1, Math.round(f.size / 1024));
      const sizeLabel = kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
      incoming.push({ name: f.name, sizeLabel });
    }
    if (incoming.length > 0) {
      setAttachments((prev) => [...prev, ...incoming].slice(0, 10));
    }
  };

  const handleSendRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    const newReq: DemoSupportRequest = {
      id: `#SUP-${Math.floor(100000 + Math.random() * 899999)}`,
      subject: selectedSubject,
      message: messageText.trim(),
      attachments: [...attachments],
      status: 'In review',
      createdAt: 'Just now',
      replies: [
        {
          id: `rep-${Date.now()}`,
          sender: 'support',
          text: `Thank you for contacting QUOTEX PRO Support regarding "${selectedSubject}". Your demo ticket has been received and a specialist will reply shortly.`,
          time: 'Just now',
        },
      ],
    };
    onCreateRequest(newReq);
    setMessageText('');
    setAttachments([]);
    setSubmitBanner(`Request ${newReq.id} sent! View it anytime in "My requests".`);
    setExpandedRequestId(newReq.id);
  };

  const activeCategoryObj =
    FAQ_CATEGORIES.find((c) => c.id === selectedFaqCat) ?? FAQ_CATEGORIES[0];
  const catHalf = Math.ceil(activeCategoryObj.items.length / 2);
  const catLeft = activeCategoryObj.items.slice(0, catHalf);
  const catRight = activeCategoryObj.items.slice(catHalf);

  const renderAccordionItem = (item: FaqItem) => {
    const isOpen = expandedQuestion === item.q;
    return (
      <div key={item.q} className="w-full">
        <button
          type="button"
          onClick={() => setExpandedQuestion(isOpen ? null : item.q)}
          className="w-full flex items-start gap-2.5 text-left py-2 group cursor-pointer"
        >
          <ChevronDown
            className={`w-4 h-4 text-[#B9C0D4] shrink-0 mt-[3px] transition-transform duration-150 ${
              isOpen ? 'rotate-180 text-[#0095FF]' : 'group-hover:text-white'
            }`}
          />
          <span
            className={`text-[13.5px] font-bold leading-[1.35] transition-colors ${
              isOpen ? 'text-[#0095FF]' : 'text-white group-hover:text-[#E5E9F5]'
            }`}
          >
            {item.q}
          </span>
        </button>
        {isOpen && (
          <div className="pl-6.5 pr-2 pb-2.5 pt-0.5 text-[12.5px] text-[#98A1BC] leading-relaxed">
            {item.a}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#1C1F2D] text-white overflow-y-auto dark-scroll select-none">
      {/* Top Pill Tab Bar */}
      <div className="px-4 sm:px-7 pt-5 pb-2 shrink-0">
        <div className="inline-flex items-center bg-[#232736] p-1 rounded-[6px] gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('my-requests')}
            className={`h-[34px] px-4 rounded-[5px] text-[13px] font-bold transition-colors flex items-center gap-2 cursor-pointer ${
              activeTab === 'my-requests'
                ? 'bg-[#353B4E] text-white shadow-sm'
                : 'text-[#C8CEDE] hover:text-white'
            }`}
          >
            <span>My requests</span>
            {requests.length > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0095FF] text-white text-[10px] font-bold flex items-center justify-center leading-none">
                {requests.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('create-request')}
            className={`h-[34px] px-4 rounded-[5px] text-[13px] font-bold transition-colors cursor-pointer ${
              activeTab === 'create-request'
                ? 'bg-[#353B4E] text-white shadow-sm'
                : 'text-[#C8CEDE] hover:text-white'
            }`}
          >
            Create request
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('faq')}
            className={`h-[34px] px-4 rounded-[5px] text-[13px] font-bold transition-colors cursor-pointer ${
              activeTab === 'faq'
                ? 'bg-[#353B4E] text-white shadow-sm'
                : 'text-[#C8CEDE] hover:text-white'
            }`}
          >
            FAQ
          </button>
        </div>
      </div>

      {/* TAB 1: MY REQUESTS (Screenshot 012512) */}
      {activeTab === 'my-requests' && (
        <div className="flex-1 flex flex-col px-4 sm:px-7 pb-10">
          {requests.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-16">
              <img
                src="/assets/icons/support/sup_red_q.png"
                alt="No requests"
                className="w-[38px] h-[38px] object-contain mb-4 opacity-85"
              />
              <h2 className="text-[19px] font-bold text-white mb-2">
                You don&apos;t have any opened requests
              </h2>
              <p className="text-[13.5px] text-[#7D859F] max-w-[330px] leading-snug mb-5">
                If you have any questions, you might find answers in the our FAQ Section
              </p>
              <button
                type="button"
                onClick={() => {
                  setActiveTab('create-request');
                  setComposerVisible(true);
                }}
                className="h-[38px] px-5 rounded-[5px] bg-[#353B4E] hover:bg-[#41485F] text-white text-[13px] font-bold transition-colors cursor-pointer"
              >
                Create request
              </button>
            </div>
          ) : (
            <div className="w-full max-w-[920px] mx-auto pt-6 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-2 border-b border-[#2A2F42]">
                <div>
                  <h2 className="text-[18px] font-bold text-white">
                    My support requests ({requests.length})
                  </h2>
                  <p className="text-[12px] text-[#838BA6] mt-0.5">
                    Demo support tickets submitted to quotexpro@support.mail
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openContactComposer}
                  className="h-[36px] px-4 rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] text-white text-[12.5px] font-bold cursor-pointer"
                >
                  + Create request
                </button>
              </div>

              <div className="flex flex-col gap-3">
                {requests.map((req) => {
                  const isOpen = expandedRequestId === req.id;
                  const draft = replyDrafts[req.id] ?? '';
                  return (
                    <div
                      key={req.id}
                      className="rounded-[6px] bg-[#222738] border border-[#2F364C] overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setExpandedRequestId(isOpen ? null : req.id)}
                        className="w-full px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-left hover:bg-[#272D41] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-[12px] font-bold text-[#0095FF] shrink-0">
                            {req.id}
                          </span>
                          <span className="px-2 py-0.5 rounded-[4px] bg-[#2E354B] text-[11px] font-semibold text-white shrink-0">
                            {req.subject}
                          </span>
                          <span className="text-[13px] text-[#D6DBE8] truncate">
                            {req.message}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {req.attachments.length > 0 && (
                            <span className="text-[11px] text-[#8E96B0] flex items-center gap-1">
                              <Paperclip className="w-3 h-3" />
                              {req.attachments.length}
                            </span>
                          )}
                          <span className="px-2.5 py-0.5 rounded-[4px] bg-[#0FAF59]/15 text-[#13C264] text-[11px] font-bold">
                            {req.status}
                          </span>
                          <span className="text-[11px] text-[#7D859F]">{req.createdAt}</span>
                          <ChevronDown
                            className={`w-4 h-4 text-[#8E96B0] transition-transform ${
                              isOpen ? 'rotate-180' : ''
                            }`}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="px-4 pb-4 pt-3 border-t border-[#2E354A] bg-[#1D2130] flex flex-col gap-3">
                          <div className="p-3 rounded-[5px] bg-[#262C3F] text-[13px] text-[#E6E9F4] leading-relaxed">
                            <div className="text-[11px] font-bold text-[#8E96B0] mb-1">
                              You · {req.createdAt}
                            </div>
                            {req.message}
                            {req.attachments.length > 0 && (
                              <div className="mt-2.5 flex flex-wrap gap-1.5">
                                {req.attachments.map((att, idx) => (
                                  <span
                                    key={`${att.name}-${idx}`}
                                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-[4px] bg-[#1C202E] border border-[#323A52] text-[11px] text-[#B8C0D6]"
                                  >
                                    <Paperclip className="w-3 h-3 text-[#0095FF]" />
                                    {att.name} ({att.sizeLabel})
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          {req.replies.map((rep) => (
                            <div
                              key={rep.id}
                              className={`p-3 rounded-[5px] text-[12.5px] leading-relaxed ${
                                rep.sender === 'support'
                                  ? 'bg-[#1D283D] border border-[#2A3F66] text-[#D6E2FA]'
                                  : 'bg-[#262C3F] text-[#E6E9F4]'
                              }`}
                            >
                              <div className="text-[11px] font-bold text-[#7FAEEB] mb-1">
                                {rep.sender === 'support' ? 'QUOTEX PRO Support' : 'You'} · {rep.time}
                              </div>
                              {rep.text}
                            </div>
                          ))}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!draft.trim()) return;
                              onAddReply(req.id, draft.trim());
                              setReplyDrafts((prev) => ({ ...prev, [req.id]: '' }));
                            }}
                            className="flex gap-2 pt-1"
                          >
                            <input
                              type="text"
                              value={draft}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              placeholder="Write a reply to support..."
                              className="flex-1 h-[36px] px-3 rounded-[5px] bg-[#222738] border border-[#353C54] text-[12.5px] text-white placeholder-[#68708B] focus:outline-none focus:border-[#0095FF]"
                            />
                            <button
                              type="submit"
                              className="h-[36px] px-4 rounded-[5px] bg-[#0095FF] hover:bg-[#1AA1FF] text-white text-[12.5px] font-bold flex items-center gap-1.5 cursor-pointer"
                            >
                              <Send className="w-3.5 h-3.5" />
                              <span>Reply</span>
                            </button>
                          </form>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: CREATE REQUEST (Default View - Screenshots 012521 & 012601) */}
      {activeTab === 'create-request' && (
        <div className="w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-8 pb-16 flex flex-col items-center">
          {/* Red '?' Badge + Heading */}
          <img
            src="/assets/icons/support/sup_red_q.png"
            alt="Support FAQ"
            className="w-[38px] h-[38px] object-contain mb-3.5"
          />
          <h1 className="text-[20px] font-bold text-white text-center mb-7">
            Frequently Asked Questions
          </h1>

          {/* 2-Column Expandable FAQ Grid */}
          <div className="w-full border-t border-b border-[#2B3042] py-7 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2.5">
            <div className="flex flex-col gap-2">
              {CREATE_REQUEST_FAQS_LEFT.map(renderAccordionItem)}
            </div>
            <div className="flex flex-col gap-2">
              {CREATE_REQUEST_FAQS_RIGHT.map(renderAccordionItem)}
            </div>
          </div>

          {/* Contact Customer Support Box */}
          <div className="mt-8 bg-[#1F273B] rounded-[6px] px-5 py-3.5 flex items-center gap-3.5">
            <img
              src="/assets/icons/support/sup_contact_q.png"
              alt="Contact customer support"
              className="w-[34px] h-[34px] object-contain shrink-0"
            />
            <div className="text-left">
              <div className="text-[13px] font-semibold text-[#E5E9F5] leading-snug">
                Didn&apos;t find an answer to your question?
              </div>
              <button
                type="button"
                onClick={() => {
                  setComposerVisible(true);
                  setSubmitBanner(null);
                  setTimeout(() => {
                    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                  }, 50);
                }}
                className="text-[13px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer mt-0.5"
              >
                Contact customer support
              </button>
            </div>
          </div>

          {/* Select Subject & Message Composer (Revealed when Contact customer support is clicked - Screenshot 012601) */}
          {composerVisible && (
            <div ref={composerRef} className="w-full max-w-[740px] mt-7 flex flex-col items-center">
              <h2 className="text-[15px] font-bold text-white mb-4">Select subject</h2>

              {/* 3 Subject Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 mb-5">
                {(['Verification', 'Deposit / Withdrawal', 'Other issue'] as SupportSubject[]).map(
                  (subj) => {
                    const active = selectedSubject === subj;
                    return (
                      <button
                        key={subj}
                        type="button"
                        onClick={() => setSelectedSubject(subj)}
                        className={`h-[36px] px-4 rounded-[5px] text-[13px] font-bold transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#282D3E] border border-[#0095FF] text-white'
                            : 'bg-[#262B3C] border border-transparent text-[#D6DBE8] hover:bg-[#2F3549] hover:text-white'
                        }`}
                      >
                        {subj}
                      </button>
                    );
                  }
                )}
              </div>

              {/* Request Composer Card */}
              <form
                onSubmit={handleSendRequest}
                className="w-full bg-[#222738] border border-[#2F364C] rounded-[6px] p-5 sm:p-6 relative"
              >
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-[16px] font-bold text-white">{selectedSubject}</h3>
                  <button
                    type="button"
                    onClick={() => setComposerVisible(false)}
                    aria-label="Close request composer"
                    className="text-[#7D859F] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Outlined Message Input with Floating Legend */}
                <div className="relative border border-[#3E455C] focus-within:border-[#0095FF] rounded-[4px] mb-4 transition-colors">
                  <span className="absolute -top-2 left-3 px-1 bg-[#222738] text-[11px] font-semibold text-[#8E96B0]">
                    Message
                  </span>
                  <textarea
                    rows={3}
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    placeholder="Your message..."
                    className="w-full bg-transparent px-3.5 pt-3 pb-2.5 text-[13px] text-white placeholder-[#5D6580] focus:outline-none resize-y min-h-[82px]"
                  />
                </div>

                {/* Attachments Drag-and-Drop Dashed Zone */}
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".jpg,.jpeg,.png,.pdf,.heic,.heif"
                  onChange={(e) => {
                    handleFilesSelected(e.target.files);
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
                    handleFilesSelected(e.dataTransfer.files);
                  }}
                  className={`w-full rounded-[4px] border border-dashed py-5 px-4 text-center cursor-pointer transition-colors mb-4 ${
                    isDragging
                      ? 'border-[#3DB1FF] bg-[#1F3557]/70'
                      : 'border-[#1E6CD4] bg-[#1B2B46]/55 hover:bg-[#1E314F]/70'
                  }`}
                >
                  <div className="text-[13px] font-bold text-white mb-1">Attachments</div>
                  <div className="text-[11.5px] text-[#D6DBE8]">Click or Drop files here</div>
                  <div className="text-[11px] text-[#8E96B0] mt-0.5">
                    Formats: jpg, jpeg, png, pdf, heic, heif • Max: 2 Mb, 10 files
                  </div>
                </div>

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mb-4">
                    {attachments.map((file, idx) => (
                      <div
                        key={`${file.name}-${idx}`}
                        className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[4px] bg-[#1B1F2D] border border-[#343C54] text-[11.5px] text-[#D6DBE8]"
                      >
                        <Paperclip className="w-3 h-3 text-[#0095FF]" />
                        <span className="max-w-[180px] truncate">{file.name}</span>
                        <span className="text-[#7D859F]">({file.sizeLabel})</span>
                        <button
                          type="button"
                          onClick={() =>
                            setAttachments((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-[#7D859F] hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Send Request Green Button */}
                <button
                  type="submit"
                  disabled={!messageText.trim()}
                  className="w-full h-[40px] rounded-[4px] bg-[#0FAF59] hover:bg-[#13C264] disabled:opacity-55 disabled:cursor-not-allowed text-white text-[13.5px] font-bold transition-colors cursor-pointer"
                >
                  Send request
                </button>

                {submitBanner && (
                  <div className="mt-3 p-3 rounded-[5px] bg-[#0FAF59]/15 border border-[#0FAF59]/40 flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#13C264] font-semibold">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {submitBanner}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('my-requests')}
                      className="text-white underline hover:text-[#13C264] cursor-pointer"
                    >
                      Open My requests
                    </button>
                  </div>
                )}
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: FAQ (Screenshot 012536) */}
      {activeTab === 'faq' && (
        <div className="w-full max-w-[960px] mx-auto px-4 sm:px-6 pt-8 pb-16 flex flex-col items-center">
          <h1 className="text-[20px] font-bold text-white text-center mb-7">
            Frequently Asked Questions
          </h1>

          {/* 6 Category Cards Row */}
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-8">
            {FAQ_CATEGORIES.map((cat) => {
              const isSelected = selectedFaqCat === cat.id;
              // Dark icon by default (platform): keep dark on active white card, invert on dark card.
              // White icons by default (others): brightness-0 on active white card, normal on dark card.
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

          {/* 2-Column Expandable Accordion for Selected Category */}
          <div className="w-full border-t border-b border-[#2B3042] py-7 grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-2.5">
            <div className="flex flex-col gap-2">{catLeft.map(renderAccordionItem)}</div>
            <div className="flex flex-col gap-2">{catRight.map(renderAccordionItem)}</div>
          </div>

          {/* Contact Customer Support Box */}
          <div className="mt-8 bg-[#1F273B] rounded-[6px] px-5 py-3.5 flex items-center gap-3.5">
            <img
              src="/assets/icons/support/sup_contact_q.png"
              alt="Contact customer support"
              className="w-[34px] h-[34px] object-contain shrink-0"
            />
            <div className="text-left">
              <div className="text-[13px] font-semibold text-[#E5E9F5] leading-snug">
                Didn&apos;t find an answer to your question?
              </div>
              <button
                type="button"
                onClick={openContactComposer}
                className="text-[13px] font-bold text-[#0095FF] hover:text-[#3DB1FF] cursor-pointer mt-0.5"
              >
                Contact customer support
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
