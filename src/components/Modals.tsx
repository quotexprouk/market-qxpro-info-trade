import React, { useState } from 'react';
import {
  X,
  CheckCircle2,
  Trophy,
  ShieldCheck,
  Bell,
  MessageSquare,
  Sparkles,
  ArrowUp,
  ArrowDown,
  ChevronDown,
  ArrowRight,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { AssetPair, CurrencyCode, TradeOrder } from '../types/trading';
import { CURRENCIES, getCurrencyConfig, getExchangeRate } from '../data/currencies';
import { SidebarSection } from './LeftSidebar';
import { SelectPairPanel } from './SelectPairPanel';
import { PairInformationModal } from './PairInformationModal';

export type ActiveModal =
  | null
  | { type: 'deposit' }
  | { type: 'withdrawal' }
  | { type: 'notifications' }
  | { type: 'pairInfo' }
  | { type: 'pairPicker' }
  | { type: 'mobileOrders' }
  | { type: 'transactions' }
  | { type: 'about' }
  | { type: 'logout' }
  | { type: 'exchangeCurrency' }
  | { type: 'dailyLimit' }
  | { type: 'runOutOfFunds' }
  | {
      type: 'accountTypeChanged';
      fromMode: 'live' | 'demo';
      toMode: 'live' | 'demo';
      liveBalance: number;
      demoBalance: number;
    }
  | { type: 'sidebar'; section: Exclude<SidebarSection, 'trade'> };

interface ModalsProps {
  modal: ActiveModal;
  activePair: AssetPair;
  allPairs: AssetPair[];
  openTabIds: string[];
  favoriteIds: string[];
  currentPrice: number;
  utcNowMs: number;
  liveBalance: number;
  lastDepositInfo?: { amount: number; dateMs: number };
  accountCurrency: CurrencyCode;
  dailyLossLimit: number | null;
  dailyNetLoss: number;
  alerts: Array<{ id: string; symbol: string; price: number }>;
  trades: TradeOrder[];
  onClose: () => void;
  onOpenDeposit?: () => void;
  onSelectPair: (pair: AssetPair) => void;
  onToggleFavorite: (pairId: string) => void;
  onDeposit: (amount: number) => void;
  onWithdraw: (amount: number) => void;
  onExchangeCurrency: (targetCurrency: CurrencyCode) => void;
  onSetDailyLimit: (limit: number | null) => void;
  onClearNotifications: () => void;
  onConfirmLogout?: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  modal,
  activePair,
  allPairs,
  openTabIds,
  favoriteIds,
  currentPrice,
  utcNowMs,
  liveBalance,
  lastDepositInfo,
  accountCurrency,
  dailyLossLimit,
  dailyNetLoss,
  alerts,
  trades,
  onClose,
  onOpenDeposit,
  onSelectPair,
  onToggleFavorite,
  onDeposit,
  onWithdraw,
  onExchangeCurrency,
  onSetDailyLimit,
  onClearNotifications,
  onConfirmLogout,
}) => {
  const [amountInput, setAmountInput] = useState('100');
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [mobileOrderTab, setMobileOrderTab] = useState<'trades' | 'orders'>('trades');

  const availableTargets = CURRENCIES.filter((c) => c.code !== accountCurrency);
  const defaultTarget =
    availableTargets.find((c) => c.code === 'BDT')?.code ??
    availableTargets[0]?.code ??
    'GBP';
  const [targetCurrency, setTargetCurrency] = useState<CurrencyCode>(defaultTarget);
  const [currencyMenuOpen, setCurrencyMenuOpen] = useState(false);
  const [limitInput, setLimitInput] = useState(
    dailyLossLimit !== null ? String(dailyLossLimit) : '100'
  );

  React.useEffect(() => {
    if (modal?.type === 'exchangeCurrency') {
      const nextDefault =
        CURRENCIES.find((c) => c.code !== accountCurrency && c.code === 'BDT')?.code ??
        CURRENCIES.find((c) => c.code !== accountCurrency)?.code ??
        'GBP';
      setTargetCurrency(nextDefault);
      setCurrencyMenuOpen(false);
    } else if (modal?.type === 'dailyLimit') {
      setLimitInput(dailyLossLimit !== null ? String(dailyLossLimit) : '100');
    }
  }, [modal, accountCurrency, dailyLossLimit]);

  if (!modal) return null;

  const fromCfg = getCurrencyConfig(accountCurrency);
  const toCfg = getCurrencyConfig(targetCurrency);
  const exchangeRate = getExchangeRate(accountCurrency, targetCurrency);
  const exchangeReceiveAmount = Number((liveBalance * exchangeRate * 0.97).toFixed(2));

  const closeAndReset = () => {
    setDoneMessage(null);
    setCurrencyMenuOpen(false);
    onClose();
  };

  const mobileOrdersList = trades.filter((t) =>
    mobileOrderTab === 'orders' ? t.status === 'pending' : t.status !== 'pending'
  );

  const isJoinUsModal = modal.type === 'sidebar' && modal.section === 'joinus';

  const modalMaxWidthClass =
    modal.type === 'pairInfo'
      ? 'max-w-[780px] overflow-visible bg-transparent'
      : modal.type === 'pairPicker'
      ? 'max-w-full w-full h-[100dvh]'
      : modal.type === 'runOutOfFunds'
      ? 'max-w-[730px] bg-[#2B3040] rounded-[6px] overflow-hidden trade-opened-toast-enter'
      : modal.type === 'accountTypeChanged'
      ? 'max-w-[420px] w-full bg-[#2B3040] rounded-[6px] overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.55)] modal-pop-120fps'
      : modal.type === 'exchangeCurrency'
      ? 'max-w-[492px] bg-[#242838] border border-[#343A4F] rounded-[8px] overflow-visible'
      : isJoinUsModal
      ? 'max-w-[528px] bg-[#2B3040] border border-[#373E52] rounded-[6px] overflow-hidden'
      : 'max-w-[440px] bg-[#23273A] border border-[#383F56] rounded-[10px] overflow-hidden';

  return (
    <div
      className={`backdrop-fade-120fps fixed inset-0 z-50 flex items-center justify-center ${
        modal.type === 'pairPicker'
          ? 'p-0 overflow-hidden bg-[#1B1D24]'
          : modal.type === 'accountTypeChanged'
          ? 'p-2 sm:p-4 overflow-y-auto dark-scroll bg-[#1C1F2D]/65 backdrop-blur-[4px]'
          : 'p-2 sm:p-4 overflow-y-auto dark-scroll bg-black/60 backdrop-blur-[2px]'
      }`}
      onClick={closeAndReset}
    >
      <div
        className={`w-full ${modal.type === 'pairPicker' ? 'h-full' : 'my-auto'} ${modalMaxWidthClass} ${
          modal.type === 'runOutOfFunds' || modal.type === 'pairPicker' ? '' : 'modal-pop-120fps'
        } shadow-2xl text-white`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile Pair Picker Modal */}
        {modal.type === 'pairPicker' && (
          <SelectPairPanel
            allPairs={allPairs}
            openTabIds={openTabIds}
            activePairId={activePair.id}
            favoriteIds={favoriteIds}
            onToggleFavorite={onToggleFavorite}
            onSelectPair={(pair) => {
              onSelectPair(pair);
              closeAndReset();
            }}
            onClose={closeAndReset}
            mobileModal
          />
        )}

        {/* Mobile Trades / Orders Drawer Modal */}
        {modal.type === 'mobileOrders' && (
          <div className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-bold">Trades & Orders</h2>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#1C1F2D] rounded-[6px] mb-3">
              <button
                onClick={() => setMobileOrderTab('trades')}
                className={`py-1.5 rounded-[4px] text-[12px] font-bold cursor-pointer ${
                  mobileOrderTab === 'trades' ? 'bg-[#2B3040] text-white' : 'text-[#8E96B0]'
                }`}
              >
                Trades ({trades.filter((t) => t.status !== 'pending').length})
              </button>
              <button
                onClick={() => setMobileOrderTab('orders')}
                className={`py-1.5 rounded-[4px] text-[12px] font-bold cursor-pointer ${
                  mobileOrderTab === 'orders' ? 'bg-[#2B3040] text-white' : 'text-[#8E96B0]'
                }`}
              >
                Orders ({trades.filter((t) => t.status === 'pending').length})
              </button>
            </div>
            <div className="max-h-[300px] overflow-y-auto dark-scroll flex flex-col gap-2">
              {mobileOrdersList.length === 0 ? (
                <div className="py-8 flex flex-col items-center justify-center gap-2 text-center">
                  <div className="w-[46px] h-[46px] rounded-full bg-[#353C52] flex items-center justify-center">
                    <img
                      src="/assets/icons/icon_orders_empty.png"
                      alt="Empty"
                      className="w-[22px] h-[20px] object-contain"
                    />
                  </div>
                  <p className="text-[12px] text-[#8E96B0] max-w-[210px]">
                    {mobileOrderTab === 'orders'
                      ? 'Order list is empty. Create a pending trade using the form.'
                      : 'No trades yet. Tap Buy or Sell to open a trade.'}
                  </p>
                </div>
              ) : (
                mobileOrdersList.map((t) => {
                  const pairObj = allPairs.find((p) => p.id === t.pairId) ?? activePair;
                  const refPrice = t.pairId === activePair.id ? currentPrice : t.entryPrice;
                  const isOpen = t.status === 'open';
                  const isWinning =
                    t.status === 'won' ||
                    (isOpen &&
                      ((t.direction === 'buy' && refPrice > t.entryPrice) ||
                        (t.direction === 'sell' && refPrice < t.entryPrice)));
                  const totalRet = (t.amount * (1 + t.payoutRate / 100)).toFixed(2);
                  const liveProfit =
                    t.status === 'won'
                      ? `+${totalRet} $`
                      : t.status === 'lost'
                      ? `-${t.amount.toFixed(2)} $`
                      : isWinning
                      ? `+${totalRet} $`
                      : `-${t.amount.toFixed(2)} $`;
                  const remSec = Math.max(0, Math.ceil((t.expiryTime - utcNowMs) / 1000));
                  const remLabel = isOpen
                    ? remSec < 60
                      ? `00:${String(remSec).padStart(2, '0')}`
                      : `00:${String(Math.floor(remSec / 60)).padStart(2, '0')}:${String(remSec % 60).padStart(2, '0')}`
                    : 'Closed';

                  return (
                    <div
                      key={t.id}
                      className="rounded-[6px] bg-[#1C1F2D] border border-[#32384E] p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={pairObj.icon}
                          alt={t.symbol}
                          className="w-[18px] h-[17px] object-contain shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[12px] font-bold truncate">{t.symbol}</div>
                          <div className="flex items-center gap-1.5 text-[10.5px] text-[#8E96B0] tabular-nums mt-0.5">
                            <span
                              className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                                t.direction === 'buy' ? 'bg-[#0FAF59]' : 'bg-[#EC5543]'
                              }`}
                            >
                              {t.direction === 'buy' ? (
                                <ArrowUp className="w-2.5 h-2.5 text-white" />
                              ) : (
                                <ArrowDown className="w-2.5 h-2.5 text-white" />
                              )}
                            </span>
                            <span className="text-white font-semibold">{t.amount} $</span>
                            <span>· {t.entryPrice.toFixed(pairObj.decimals)}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end shrink-0 tabular-nums">
                        <span className="text-[11px] font-mono-num text-white">{remLabel}</span>
                        <span
                          className={`text-[12px] font-bold ${
                            t.status === 'lost' || (!isWinning && isOpen)
                              ? 'text-[#EC5543]'
                              : isWinning
                              ? 'text-[#0FAF59]'
                              : 'text-[#8E96B0]'
                          }`}
                        >
                          {liveProfit}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Deposit Modal */}
        {modal.type === 'deposit' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[16px] font-bold">Deposit to Live Account</h2>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {doneMessage ? (
              <div className="py-6 flex flex-col items-center text-center gap-3">
                <CheckCircle2 className="w-10 h-10 text-[#0FAF59]" />
                <p className="text-[14px] font-semibold">{doneMessage}</p>
                <button
                  onClick={closeAndReset}
                  className="mt-2 px-5 py-2 rounded-[6px] bg-[#0FAF59] font-bold text-[13px] cursor-pointer"
                >
                  Back to Chart
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {['50', '100', '250', '500'].map((val) => (
                    <button
                      key={val}
                      onClick={() => setAmountInput(val)}
                      className={`py-2 rounded-[6px] text-[13px] font-bold tabular-nums border cursor-pointer ${
                        amountInput === val
                          ? 'bg-[#0FAF59]/20 border-[#0FAF59] text-[#0FAF59]'
                          : 'bg-[#1C1F2D] border-[#343B52] text-[#D6DBE8] hover:border-[#4B5575]'
                      }`}
                    >
                      ${val}
                    </button>
                  ))}
                </div>
                <label className="block text-[11.5px] text-[#8E96B0] mb-1.5">
                  Amount ({accountCurrency})
                </label>
                <input
                  type="number"
                  min={10}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full h-[42px] px-3 rounded-[6px] bg-[#1C1F2D] border border-[#383F56] text-[15px] font-bold tabular-nums focus:outline-none focus:border-[#0FAF59] mb-4"
                />
                <button
                  onClick={() => {
                    const n = Math.max(10, Number(amountInput) || 100);
                    onDeposit(n);
                    setDoneMessage(`${fromCfg.symbol}${n.toFixed(2)} credited to your Live Account.`);
                  }}
                  className="w-full h-[42px] rounded-[6px] bg-[#0FAF59] hover:bg-[#13C264] font-bold text-[14px] cursor-pointer"
                >
                  Confirm Deposit
                </button>
              </>
            )}
          </div>
        )}

        {/* Withdrawal Modal */}
        {modal.type === 'withdrawal' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[16px] font-bold">Withdraw Funds</h2>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {doneMessage ? (
              <div className="py-6 flex flex-col items-center text-center gap-3">
                <CheckCircle2 className="w-10 h-10 text-[#0095FF]" />
                <p className="text-[14px] font-semibold">{doneMessage}</p>
                <button
                  onClick={closeAndReset}
                  className="mt-2 px-5 py-2 rounded-[6px] bg-[#0095FF] font-bold text-[13px] cursor-pointer"
                >
                  Done
                </button>
              </div>
            ) : (
              <>
                <p className="text-[12.5px] text-[#8E96B0] mb-3">
                  Available Live Balance:{' '}
                  <span className="text-white font-bold tabular-nums">
                    {fromCfg.symbol}{liveBalance.toFixed(2)}
                  </span>
                </p>
                <input
                  type="number"
                  min={10}
                  max={liveBalance}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-full h-[42px] px-3 rounded-[6px] bg-[#1C1F2D] border border-[#383F56] text-[15px] font-bold tabular-nums focus:outline-none focus:border-[#0095FF] mb-4"
                />
                <button
                  onClick={() => {
                    const n = Math.min(liveBalance, Math.max(10, Number(amountInput) || 50));
                    onWithdraw(n);
                    setDoneMessage(`Withdrawal request for ${fromCfg.symbol}${n.toFixed(2)} submitted.`);
                  }}
                  className="w-full h-[42px] rounded-[6px] bg-[#454D66] hover:bg-[#525B78] font-bold text-[14px] cursor-pointer"
                >
                  Request Withdrawal
                </button>
              </>
            )}
          </div>
        )}

        {/* Notifications Modal */}
        {modal.type === 'notifications' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#0095FF]" />
                <h2 className="text-[15px] font-bold">Platform Notifications</h2>
              </div>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[280px] overflow-y-auto dark-scroll flex flex-col gap-2 mb-3">
              {alerts.map((al) => (
                <div
                  key={al.id}
                  className="p-2.5 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] flex items-center justify-between text-[12px]"
                >
                  <span className="font-semibold">Price Alert Set: {al.symbol}</span>
                  <span className="font-mono-num text-[#0095FF] font-bold">{al.price}</span>
                </div>
              ))}
              <div className="p-2.5 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] text-[12px]">
                <div className="font-bold text-white">USD/BDT (OTC) Payout Boosted</div>
                <div className="text-[#8E96B0] mt-0.5">Payout increased to 95% for active traders.</div>
              </div>
              <div className="p-2.5 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] text-[12px]">
                <div className="font-bold text-white">Trader of the Year 2026</div>
                <div className="text-[#8E96B0] mt-0.5">Seasonal tournament leaderboard is now live.</div>
              </div>
            </div>
            <button
              onClick={() => {
                onClearNotifications();
                closeAndReset();
              }}
              className="w-full h-[36px] rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] text-[12.5px] font-bold cursor-pointer"
            >
              Mark all as read
            </button>
          </div>
        )}

        {/* Pair Information Modal */}
        {modal.type === 'pairInfo' && (
          <PairInformationModal
            pair={activePair}
            currentPrice={currentPrice}
            utcNowMs={utcNowMs}
            accountCurrency={accountCurrency}
            onClose={closeAndReset}
          />
        )}

        {/* Join Us Social Networks Modal (exact match to uploaded screenshot) */}
        {modal.type === 'sidebar' && modal.section === 'joinus' && (
          <div className="relative px-7 sm:px-8 pt-7 pb-10 min-h-[445px] flex flex-col justify-between select-none overflow-hidden">
            {/* Close X */}
            <button
              type="button"
              onClick={closeAndReset}
              aria-label="Close"
              className="absolute top-6 right-6 text-[#8E96B0] hover:text-white transition-colors cursor-pointer z-20 p-1"
            >
              <X className="w-[18px] h-[18px] stroke-[2]" />
            </button>

            <div className="relative z-10">
              <h2 className="text-[20px] sm:text-[21px] font-bold text-white leading-snug pr-8">
                Connect with Us Across Social Networks!
              </h2>

              <p className="mt-5 text-[13.5px] text-[#DCE1EE] leading-[1.52] max-w-[366px]">
                Don&apos;t miss out on the latest news, offers, and insights! Join our social networks today to stay informed and connected with us. Get exclusive updates directly in your feed and be the first to know about exciting developments in our company.
              </p>

              {/* 3 Social Redirect Links (auto-redirect / open native app via Universal Links) */}
              <div className="mt-7 flex flex-col gap-[22px] w-full sm:w-[286px]">
                <a
                  href="https://www.instagram.com/quotex_io/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-[42px] px-5 rounded-[5px] bg-[#4A5062] hover:bg-[#565E73] active:scale-[0.99] transition-all flex items-center gap-3.5 text-white text-[13.5px] font-bold cursor-pointer shadow-sm"
                >
                  <img
                    src="/assets/icons/social_instagram.png"
                    alt="Instagram"
                    className="w-[19px] h-[20px] rounded-[4px] object-contain shrink-0"
                  />
                  <span>Follow us on Instagram</span>
                </a>

                <a
                  href="https://www.facebook.com/quotexio/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-[42px] px-5 rounded-[5px] bg-[#4A5062] hover:bg-[#565E73] active:scale-[0.99] transition-all flex items-center gap-3.5 text-white text-[13.5px] font-bold cursor-pointer shadow-sm"
                >
                  <img
                    src="/assets/icons/social_facebook.png"
                    alt="Facebook"
                    className="w-[19px] h-[20px] rounded-[4px] object-contain shrink-0"
                  />
                  <span>Follow us on Facebook</span>
                </a>

                <a
                  href="https://t.me/quotex_official"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-[42px] px-5 rounded-[5px] bg-[#4A5062] hover:bg-[#565E73] active:scale-[0.99] transition-all flex items-center gap-3.5 text-white text-[13.5px] font-bold cursor-pointer shadow-sm"
                >
                  <span className="w-[19px] h-[19px] rounded-[4px] bg-white p-[1.5px] flex items-center justify-center shrink-0">
                    <img
                      src="/assets/icons/social_telegram.png"
                      alt="Telegram"
                      className="w-full h-full object-contain"
                    />
                  </span>
                  <span>Follow us on Telegram</span>
                </a>
              </div>
            </div>

            {/* Bottom-Right Cropped Smartphone + Heart + Blue Chart Wave Graphic */}
            <img
              src="/assets/icons/social_phone_graphic.png"
              alt=""
              aria-hidden="true"
              className="hidden sm:block absolute bottom-0 right-[4px] w-[271px] h-auto pointer-events-none select-none z-[1]"
            />
          </div>
        )}

        {/* Sidebar Feature Modals */}
        {modal.type === 'sidebar' && modal.section !== 'joinus' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[16px] font-bold uppercase tracking-wide">
                {modal.section === 'trader2026'
                  ? 'Trader of the Year 2026'
                  : modal.section}
              </h2>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {modal.section === 'trader2026' && (
              <div className="flex flex-col items-center text-center gap-3 py-2">
                <img
                  src="/assets/icons/trader_2026.png"
                  alt="Trader of the Year 2026"
                  className="w-[96px] rounded-[10px] border border-[#3B4258]"
                />
                <p className="text-[13px] text-[#C4CBE0] leading-relaxed">
                  Compete across 1-minute sessions on <span className="font-bold text-white">QUOTEX PRO</span> to climb the 2026 seasonal championship standings.
                </p>
              </div>
            )}

            {modal.section === 'tournaments' && (
              <div className="space-y-2.5 text-[13px]">
                {[
                  ['Daily Sprint Cup', '$5,000 Prize Pool', 'Free Entry'],
                  ['Weekend OTC Masters', '$15,000 Prize Pool', '$10 Entry'],
                  ['Pro Scalper Arena', '$25,000 Prize Pool', '$25 Entry'],
                  ['QUOTEX PRO Championship', '$100,000 Prize Pool', 'Qualified'],
                ].map(([name, prize, entry]) => (
                  <div
                    key={name}
                    className="p-3 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <Trophy className="w-4 h-4 text-[#F5A623]" />
                      <div>
                        <div className="font-bold text-white">{name}</div>
                        <div className="text-[11px] text-[#8E96B0]">{prize}</div>
                      </div>
                    </div>
                    <span className="text-[11px] font-bold text-[#0095FF]">{entry}</span>
                  </div>
                ))}
              </div>
            )}

            {modal.section === 'market' && (
              <div className="space-y-2.5 text-[13px]">
                {[
                  ['Risk-Free Trade $10', 'Protect one losing trade', '1,200 pts'],
                  ['+3% Payout Booster (24h)', 'Boost asset returns', '2,500 pts'],
                  ['Cashback 10% Weekly', 'Automatic rebate', '4,000 pts'],
                  ['VIP Signal Pack', 'Live momentum alerts', '5,500 pts'],
                ].map(([title, desc, cost]) => (
                  <div
                    key={title}
                    className="p-3 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-[#0095FF]" />
                      <div>
                        <div className="font-bold text-white">{title}</div>
                        <div className="text-[11px] text-[#8E96B0]">{desc}</div>
                      </div>
                    </div>
                    <span className="text-[11.5px] font-bold text-[#0FAF59]">{cost}</span>
                  </div>
                ))}
              </div>
            )}

            {modal.section === 'account' && (
              <div className="space-y-2.5 text-[13px]">
                <div className="p-3 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#0FAF59]" />
                  <div>
                    <div className="font-bold">Verified Trader Profile</div>
                    <div className="text-[11.5px] text-[#8E96B0]">quotexpro@support.mail</div>
                    <div className="text-[11.5px] text-[#0FAF59] font-semibold mt-0.5 tabular-nums">
                      Live Balance: {fromCfg.symbol}{liveBalance.toFixed(2)} ({accountCurrency})
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(modal.section === 'support' || modal.section === 'help' || modal.section === 'more' || modal.section === 'settings') && (
              <div className="p-3.5 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] flex items-start gap-3 text-[13px] text-[#C4CBE0]">
                <MessageSquare className="w-5 h-5 text-[#0FAF59] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-white mb-1">QUOTEX PRO Desk</div>
                  <p className="leading-relaxed">
                    Chart controls: drag in any direction (up, down, left, right) to pan smoothly, pinch/scroll or use - / + to zoom, and double-click to return to the live 1-minute candle.
                  </p>
                </div>
              </div>
            )}

            <button
              onClick={closeAndReset}
              className="mt-4 w-full h-[38px] rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] font-bold text-[13px] cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Transactions Modal */}
        {modal.type === 'transactions' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-bold">Transactions History</h2>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-3 rounded-[6px] bg-[#1C1F2D] border border-[#32384E] flex items-center justify-between text-[12.5px] mb-2">
              <div>
                <div className="font-bold text-white">Live Account Opening Balance</div>
                <div className="text-[11px] text-[#8E96B0]">quotexpro@support.mail</div>
              </div>
              <span className="font-mono-num font-bold text-[#0FAF59]">+{fromCfg.symbol}{liveBalance.toFixed(2)}</span>
            </div>
            <button
              onClick={closeAndReset}
              className="mt-3 w-full h-[36px] rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] font-bold text-[12.5px] cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* About Us Modal */}
        {modal.type === 'about' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <img src="/assets/icons/logo_mark.png" alt="QUOTEX PRO" className="w-5 h-5 object-contain" />
                <h2 className="text-[15px] font-bold">About QUOTEX PRO</h2>
              </div>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-[#C4CBE0] leading-relaxed mb-3">
              QUOTEX PRO is a high-speed digital options web trading terminal built for real-time 1-minute chart execution, multi-pair OTC monitoring, and instant order tracking.
            </p>
            <div className="text-[12px] text-[#8E96B0] mb-4">Support: quotexpro@support.mail</div>
            <button
              onClick={closeAndReset}
              className="w-full h-[36px] rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] font-bold text-[12.5px] cursor-pointer"
            >
              Close
            </button>
          </div>
        )}

        {/* Logout Confirmation Modal */}
        {modal.type === 'logout' && (
          <div className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-[15px] font-bold">Sign Out</h2>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[13px] text-[#C4CBE0] mb-4">
              You are currently signed in as <span className="text-white font-semibold">quotexpro@support.mail</span>. Stay connected to keep trading on QUOTEX PRO.
            </p>
            <div className="flex gap-2">
              <button
                onClick={closeAndReset}
                className="flex-1 h-[36px] rounded-[6px] bg-[#2B3040] hover:bg-[#353C54] font-bold text-[12.5px] cursor-pointer"
              >
                Stay Signed In
              </button>
              <button
                onClick={() => {
                  onConfirmLogout?.();
                  closeAndReset();
                }}
                className="flex-1 h-[36px] rounded-[6px] bg-[#DE4A3F] hover:bg-[#EC5543] font-bold text-[12.5px] cursor-pointer"
              >
                Confirm Logout
              </button>
            </div>
          </div>
        )}

        {/* Exchange Form Modal (exact replica of uploaded Currency Exchange screenshots) */}
        {modal.type === 'exchangeCurrency' && (
          <div className="p-6 relative select-none" onClick={() => setCurrencyMenuOpen(false)}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-[17px] font-bold text-white">Exchange Form</h2>
              <button
                type="button"
                onClick={closeAndReset}
                aria-label="Close Exchange Form"
                className="text-[#8E96B0] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Currency Selectors Row */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
              {/* My Currency (read-only) */}
              <div className="relative pt-1.5">
                <span className="absolute left-3 top-0 px-1 bg-[#242838] text-[10.5px] font-medium text-[#7D859F] z-10 leading-none">
                  My Currency:
                </span>
                <div className="h-[44px] rounded-[5px] border border-[#3E455C] px-3 flex items-center gap-2.5 bg-[#242838]">
                  <img
                    src={fromCfg.flag}
                    alt={fromCfg.code}
                    className="w-[22px] h-[22px] rounded-full object-contain shrink-0"
                  />
                  <span className="text-[13.5px] font-bold text-white">{fromCfg.code}</span>
                </div>
              </div>

              <div className="w-[1px] h-[44px] mt-1.5 bg-[#363D52]" />

              {/* New Currency Custom Dropdown */}
              <div className="relative pt-1.5" onClick={(e) => e.stopPropagation()}>
                <span className="absolute left-3 top-0 px-1 bg-[#242838] text-[10.5px] font-medium text-[#7D859F] z-10 leading-none">
                  New Currency:
                </span>
                <button
                  type="button"
                  onClick={() => setCurrencyMenuOpen((v) => !v)}
                  className={`w-full h-[44px] rounded-[5px] border px-3 flex items-center justify-between bg-[#242838] transition-colors cursor-pointer ${
                    currencyMenuOpen
                      ? 'border-[#9BA3BC]'
                      : 'border-[#3E455C] hover:border-[#5D6687]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <img
                      src={toCfg.flag}
                      alt={toCfg.code}
                      className="w-[22px] h-[22px] rounded-full object-contain shrink-0"
                    />
                    <span className="text-[13.5px] font-bold text-white">{toCfg.code}</span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#9BA3BC] transition-transform ${
                      currencyMenuOpen ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {currencyMenuOpen && (
                  <div className="absolute left-0 right-0 top-[56px] bg-[#2B3042] border border-[#3E455C] rounded-[5px] shadow-[0_18px_40px_rgba(0,0,0,0.75)] max-h-[246px] overflow-y-auto dark-scroll z-30">
                    {availableTargets.map((cur) => {
                      const isSelected = cur.code === targetCurrency;
                      return (
                        <button
                          key={cur.code}
                          type="button"
                          onClick={() => {
                            setTargetCurrency(cur.code);
                            setCurrencyMenuOpen(false);
                          }}
                          className={`w-full h-[49px] px-3.5 flex items-center gap-3 border-b border-[#363D54] last:border-b-0 transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#32384E]' : 'hover:bg-[#353C54]'
                          }`}
                        >
                          <img
                            src={cur.flag}
                            alt={cur.code}
                            className="w-[22px] h-[22px] rounded-full object-contain shrink-0"
                          />
                          <span
                            className={`text-[13.5px] font-bold ${
                              isSelected ? 'text-[#7D859F]' : 'text-white'
                            }`}
                          >
                            {cur.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Exchange Preview Middle Graphic */}
            <div className="flex items-center justify-center gap-3.5 sm:gap-4 mt-7">
              <div className="text-right min-w-[96px]">
                <div className="text-[11px] text-[#7D859F]">You are exchanging:</div>
                <div className="text-[14.5px] font-extrabold text-white tabular-nums mt-0.5">
                  {liveBalance.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  {fromCfg.code}
                </div>
              </div>

              <div className="w-[38px] h-[38px] rounded-full bg-[#E64D3D] flex items-center justify-center text-white text-[17px] font-bold shrink-0 shadow-sm">
                {fromCfg.symbol}
              </div>

              <ArrowRight className="w-5 h-5 text-[#7D859F] shrink-0 stroke-[1.6]" />

              <div className="w-[38px] h-[38px] rounded-full bg-[#0095FF] flex items-center justify-center text-white text-[17px] font-bold shrink-0 shadow-sm">
                {toCfg.symbol}
              </div>

              <div className="text-left min-w-[96px]">
                <div className="text-[11px] text-[#7D859F]">You will receive:</div>
                <div className="text-[14.5px] font-extrabold text-white tabular-nums mt-0.5">
                  {exchangeReceiveAmount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  {toCfg.code}
                </div>
              </div>
            </div>

            {/* Fee & Rate Note */}
            <div className="text-center text-[11.5px] text-[#7D859F] mt-5 tabular-nums">
              Exchange Fee: 3%. 1 {fromCfg.code} ={' '}
              {exchangeRate >= 100
                ? exchangeRate.toFixed(0)
                : exchangeRate.toFixed(2)}{' '}
              {toCfg.code}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 mt-5">
              <button
                type="button"
                onClick={() => {
                  onExchangeCurrency(targetCurrency);
                  closeAndReset();
                }}
                className="h-[40px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.985] transition-all text-white text-[13px] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-4 h-4 stroke-[2.8]" />
                <span>Yes, proceed</span>
              </button>
              <button
                type="button"
                onClick={closeAndReset}
                className="h-[40px] rounded-[5px] bg-[#3E4352] hover:bg-[#4B5163] active:scale-[0.985] transition-all text-white text-[13px] font-bold flex items-center justify-center cursor-pointer"
              >
                No, go back
              </button>
            </div>
          </div>
        )}

        {/* Live Account Daily Stop-Loss Limit Modal */}
        {modal.type === 'dailyLimit' && (
          <div className="p-5 select-none">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-[#0095FF]" />
                <h2 className="text-[15.5px] font-bold">Live Daily Stop-Loss Limit</h2>
              </div>
              <button onClick={closeAndReset} className="text-[#8E96B0] hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-[12px] text-[#8E96B0] leading-relaxed mb-4">
              Set the maximum daily net loss allowed on your Live Account. Once reached, new Live trades are paused automatically to protect your capital.
            </p>

            <div className="grid grid-cols-4 gap-2 mb-3">
              {['50', '100', '250', '500'].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setLimitInput(val)}
                  className={`py-2 rounded-[5px] text-[12.5px] font-bold tabular-nums border cursor-pointer ${
                    limitInput === val
                      ? 'bg-[#0095FF]/20 border-[#0095FF] text-[#0095FF]'
                      : 'bg-[#1C1F2D] border-[#343B52] text-[#D6DBE8] hover:border-[#4B5575]'
                  }`}
                >
                  {fromCfg.symbol}{val}
                </button>
              ))}
            </div>

            <label className="block text-[11px] text-[#8E96B0] mb-1">
              Daily Loss Limit ({accountCurrency})
            </label>
            <input
              type="number"
              min={5}
              value={limitInput}
              onChange={(e) => setLimitInput(e.target.value)}
              className="w-full h-[40px] px-3 rounded-[6px] bg-[#1C1F2D] border border-[#383F56] text-[14.5px] font-bold tabular-nums focus:outline-none focus:border-[#0095FF] mb-3"
            />

            <div className="text-[11.5px] text-[#8E96B0] mb-4 flex items-center justify-between">
              <span>Today&apos;s Live Net Loss:</span>
              <span className="font-bold text-white tabular-nums">
                {fromCfg.symbol}{dailyNetLoss.toFixed(2)}
              </span>
            </div>

            <div className="flex gap-2">
              {dailyLossLimit !== null && (
                <button
                  type="button"
                  onClick={() => {
                    onSetDailyLimit(null);
                    closeAndReset();
                  }}
                  className="px-4 h-[38px] rounded-[6px] bg-[#363D52] hover:bg-[#444C66] text-[12.5px] font-bold cursor-pointer"
                >
                  Remove Limit
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const n = Math.max(5, Number(limitInput) || 100);
                  onSetDailyLimit(Number(n.toFixed(2)));
                  closeAndReset();
                }}
                className="flex-1 h-[38px] rounded-[6px] bg-[#0095FF] hover:bg-[#1AA1FF] text-[13px] font-bold cursor-pointer"
              >
                Save Daily Limit
              </button>
            </div>
          </div>
        )}

        {/* Live Account Out-of-Funds Modal (exact match to Screenshot 235549) */}
        {modal.type === 'runOutOfFunds' && (() => {
          const depAmt = lastDepositInfo?.amount ?? 100;
          const depDate = new Date(lastDepositInfo?.dateMs ?? utcNowMs);
          const dd = String(depDate.getDate()).padStart(2, '0');
          const mm = String(depDate.getMonth() + 1).padStart(2, '0');
          const yyyy = depDate.getFullYear();
          const depDateStr = `${dd}.${mm}.${yyyy}`;
          return (
            <div className="relative px-7 sm:px-9 py-7 select-none">
              <button
                type="button"
                onClick={closeAndReset}
                aria-label="Close"
                className="absolute top-6 right-6 text-[#8E96B0] hover:text-white transition-colors cursor-pointer p-1"
              >
                <X className="w-[18px] h-[18px] stroke-[2]" />
              </button>

              <div className="flex items-start gap-4 pr-8">
                <svg
                  viewBox="0 0 40 34"
                  className="w-[38px] h-[32px] shrink-0 text-white fill-current mt-0.5"
                  aria-hidden="true"
                >
                  <path
                    d="M6 7.5C6 4.46 8.46 2 11.5 2H31c1.1 0 2 .9 2 2v2.5H11.5C9.57 6.5 8 8.07 8 10V26c0 .55-.45 1-1 1H6V7.5z"
                    opacity="0.88"
                  />
                  <rect x="4" y="6" width="31" height="24" rx="4" />
                  <path d="M25 14h12v8H25a3 3 0 01-3-3v-2a3 3 0 013-3z" fill="#2B3040" />
                  <rect x="25.5" y="15" width="11" height="6" rx="2.5" fill="currentColor" />
                  <circle cx="29" cy="18" r="1.4" fill="#2B3040" />
                </svg>

                <div>
                  <h2 className="text-[18px] sm:text-[19px] font-bold text-white leading-tight">
                    Have you run out of funds?
                  </h2>
                  <p className="mt-1 text-[12.5px] sm:text-[13px] text-[#B8C0D4]">
                    Your balance is{' '}
                    <span className="tabular-nums">
                      {fromCfg.symbol}
                      {liveBalance.toFixed(2)}
                    </span>
                    . Top up and Continue trading with Quotex!
                  </p>
                </div>
              </div>

              <div className="mt-5 mb-5 rounded-[6px] border-[2px] border-[#0FAF59] bg-[#2B3040] px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="text-[24px] sm:text-[26px] font-bold text-[#0FAF59] tabular-nums leading-none">
                    {fromCfg.symbol}
                    {depAmt.toLocaleString('en-US', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </div>
                  <div className="mt-2 text-[12.5px] font-medium text-white">
                    Your last deposit was at {depDateStr}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAmountInput('100');
                    setDoneMessage(null);
                    onOpenDeposit?.();
                  }}
                  className="px-6 h-[42px] rounded-[5px] bg-[#0FAF59] hover:bg-[#13C264] active:scale-[0.985] transition-all text-white text-[13.5px] font-bold whitespace-nowrap cursor-pointer shrink-0"
                >
                  Top up with {fromCfg.symbol}100
                </button>
              </div>

              <p className="text-[12px] sm:text-[12.5px] text-[#B8C0D4] leading-[1.45]">
                Risk Warning: Trading in the financial markets carries risks and may not be suitable for all investors due to the high risk of losing the investment. You should only invest the amount you can afford to lose.
              </p>
            </div>
          );
        })()}

        {modal.type === 'accountTypeChanged' && (() => {
          const fmtBal = (n: number) => {
            const isZero = Math.abs(n) < 0.005;
            return `${fromCfg.symbol}${
              isZero
                ? '0'
                : n.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })
            }`;
          };
          const fromIsLive = modal.fromMode === 'live';
          const toIsLive = modal.toMode === 'live';
          const liveIcon =
            modal.liveBalance >= 10000
              ? '/assets/icons/icon_live_vip.png'
              : modal.liveBalance >= 5000
              ? '/assets/icons/icon_live_pro.png'
              : '/assets/icons/icon_live_plane.png';
          const demoIcon = '/assets/icons/icon_demo_cap.png';

          return (
            <div className="relative p-[22px] sm:p-[30px] font-['Roboto',Arial,Helvetica,sans-serif]">
              <button
                type="button"
                onClick={closeAndReset}
                aria-label="Close modal"
                className="absolute top-[16px] right-[16px] p-1 text-[#7E87A0] hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-[16px] h-[16px] stroke-[1.9]" />
              </button>

              {/* Header: 360 x 44.81, pb-20px, mb-20px, left-aligned bold white with subtle divider */}
              <div className="pb-[20px] mb-[20px] border-b border-[#40475C]">
                <h2 className="text-[20px] font-bold text-white leading-[24px] text-left pr-6">
                  Account type changed
                </h2>
              </div>

              {/* Centered Subtitle */}
              <p className="text-[13.5px] font-normal text-[#9DA5BC] text-center leading-snug">
                You are now trading on a {toIsLive ? 'Live Account' : 'Demo Account'}
              </p>

              {/* Body Block: 360 x 130.59 — faded left account (no border) -> blue arrow -> 180.8 x 90.59 bordered right account */}
              <div className="flex items-center justify-between gap-2 my-[20px]">
                {/* Previous Account (borderless, faded) */}
                <div className="flex-1 min-w-0 flex flex-col items-center justify-center opacity-50 py-2">
                  <img
                    src={fromIsLive ? liveIcon : demoIcon}
                    alt={fromIsLive ? 'Live Account' : 'Demo Account'}
                    className="w-[20px] h-[20px] object-contain mb-[6px]"
                  />
                  <span
                    className={`text-[10px] font-bold tracking-[0.03em] uppercase leading-tight whitespace-nowrap ${
                      fromIsLive ? 'text-[#0FAF59]' : 'text-[#F5A623]'
                    }`}
                  >
                    {fromIsLive ? 'LIVE ACCOUNT' : 'DEMO ACCOUNT'}
                  </span>
                  <span className="mt-[4px] text-[13.5px] font-semibold text-[#C6CCE0] tabular-nums leading-tight">
                    {fmtBal(fromIsLive ? modal.liveBalance : modal.demoBalance)}
                  </span>
                </div>

                {/* Blue Arrow */}
                <ArrowRight className="w-[16px] h-[16px] text-[#026FD3] shrink-0 stroke-[2.2]" />

                {/* Active New Account (180.8 x 90.59, subtle gray-slate 1px border) */}
                <div className="w-[168px] sm:w-[180.8px] h-[90.59px] shrink-0 rounded-[6px] border border-[#444C62] bg-[#2B3040] flex flex-col items-center justify-center px-3">
                  <img
                    src={toIsLive ? liveIcon : demoIcon}
                    alt={toIsLive ? 'Live Account' : 'Demo Account'}
                    className="w-[22px] h-[22px] object-contain mb-[6px]"
                  />
                  <span
                    className={`text-[10.5px] font-bold tracking-[0.03em] uppercase leading-tight whitespace-nowrap ${
                      toIsLive ? 'text-[#0FAF59]' : 'text-[#F5A623]'
                    }`}
                  >
                    {toIsLive ? 'LIVE ACCOUNT' : 'DEMO ACCOUNT'}
                  </span>
                  <span className="mt-[4px] text-[18px] font-bold text-white tabular-nums leading-tight">
                    {fmtBal(toIsLive ? modal.liveBalance : modal.demoBalance)}
                  </span>
                </div>
              </div>

              {/* Full-width Close Button */}
              <button
                type="button"
                onClick={closeAndReset}
                className="w-full h-[38px] rounded-[5px] bg-[#3A4155] hover:bg-[#464F68] active:scale-[0.985] transition-all text-white text-[13px] font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
