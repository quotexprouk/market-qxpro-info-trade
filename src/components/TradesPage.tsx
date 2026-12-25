import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  X,
} from 'lucide-react';
import { AccountMode, AssetPair, CurrencyCode, TradeOrder } from '../types/trading';
import { SubNavHeader, WorkspaceSubTab } from './WorkspacePages';

interface TradesPageProps {
  accountCurrency: CurrencyCode;
  currencySymbol: string;
  liveBalance: number;
  activeAccountMode: AccountMode;
  locationCountry: string;
  trades: TradeOrder[];
  allPairs: AssetPair[];
  onNavigateTab: (tab: WorkspaceSubTab) => void;
  onOpenExchangeCurrency: () => void;
  onOpenPairChart: (pairId: string) => void;
  onCancelPendingOrder?: (orderId: string) => void;
}

type TradeSubTab = 'history' | 'pending';
type AccountFilter = 'live' | 'demo' | 'all';

const ITEMS_PER_PAGE = 10;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDotDate(ms: number): string {
  const d = new Date(ms);
  return `${pad2(d.getDate())}.${pad2(d.getMonth() + 1)}.${d.getFullYear()}`;
}

function formatSlashDateTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '-';
  const d = new Date(ms);
  return `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}, ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

function toInputDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function parseInputDateStart(val: string): number | null {
  if (!val) return null;
  const parts = val.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0).getTime();
}

function parseInputDateEnd(val: string): number | null {
  if (!val) return null;
  const parts = val.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return null;
  return new Date(parts[0], parts[1] - 1, parts[2], 23, 59, 59, 999).getTime();
}

function formatPrice(val: number | undefined, decimals: number): string {
  if (typeof val !== 'number' || !Number.isFinite(val)) return '—';
  // Match Quotex compact decimals (trim trailing zeros slightly only if needed, keep clean precision)
  return val.toFixed(decimals);
}

function formatAmount(val: number, symbol: string): string {
  const formatted = val.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} ${symbol}`;
}

function MiniChartIcon() {
  return (
    <svg
      viewBox="0 0 22 18"
      className="w-[20px] h-[17px]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2.5 14.5L7.5 9.5L11 12.2L15.5 6.8L19.5 9.2"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M2.5 14.5L7.5 9.5L11 12.2L15.5 6.8L19.5 9.2V16H2.5V14.5Z"
        fill="currentColor"
        fillOpacity="0.22"
      />
      <circle cx="7.5" cy="9.5" r="1.4" fill="currentColor" />
      <circle cx="15.5" cy="6.8" r="1.4" fill="currentColor" />
    </svg>
  );
}

function CountryFlagDot({ country }: { country: string }) {
  const isBangladesh = /bangladesh|bd/i.test(country || '');
  if (isBangladesh) {
    return (
      <span
        className="w-[14px] h-[14px] rounded-full bg-[#006A4E] inline-flex items-center justify-center shrink-0"
        title={country}
      >
        <span className="w-[6px] h-[6px] rounded-full bg-[#F42A41] -translate-x-[0.5px]" />
      </span>
    );
  }
  return (
    <span
      className="w-[14px] h-[14px] rounded-full bg-[#2C3A52] border border-[#4E6180] inline-flex items-center justify-center shrink-0"
      title={country || 'Global'}
    >
      <span className="w-[5px] h-[5px] rounded-full bg-[#4BB5FF]" />
    </span>
  );
}

export const TradesPage: React.FC<TradesPageProps> = ({
  accountCurrency,
  currencySymbol,
  liveBalance,
  activeAccountMode,
  locationCountry,
  trades,
  allPairs,
  onNavigateTab,
  onOpenExchangeCurrency,
  onOpenPairChart,
  onCancelPendingOrder,
}) => {
  const [subTab, setSubTab] = useState<TradeSubTab>('history');
  const [accountFilter, setAccountFilter] = useState<AccountFilter>(activeAccountMode);
  const [page, setPage] = useState<number>(1);
  const [dateMenuOpen, setDateMenuOpen] = useState<boolean>(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState<boolean>(false);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [selectedTradeModal, setSelectedTradeModal] = useState<TradeOrder | null>(null);
  const [clientIp, setClientIp] = useState<string>('');

  const [dateRange, setDateRange] = useState<{ fromMs: number | null; toMs: number | null }>(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const oneYearAgo = new Date(
      now.getFullYear() - 1,
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    );
    const endOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59,
      999
    );
    return {
      fromMs: oneYearAgo.getTime(),
      toMs: endOfToday.getTime() || startOfToday.getTime(),
    };
  });

  const dateMenuRef = useRef<HTMLDivElement>(null);
  const accountMenuRef = useRef<HTMLDivElement>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAccountFilter(activeAccountMode);
  }, [activeAccountMode]);

  useEffect(() => {
    let active = true;
    fetch('/api/client-ip', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { ip?: string } | null) => {
        if (active && data?.ip) {
          setClientIp(String(data.ip));
        }
      })
      .catch(() => {
        // Ignore IP fetch failure
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dateMenuRef.current && !dateMenuRef.current.contains(target)) {
        setDateMenuOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const pairMap = useMemo(() => {
    const map = new Map<string, AssetPair>();
    for (const p of allPairs) {
      map.set(p.id, p);
      map.set(p.symbol, p);
    }
    return map;
  }, [allPairs]);

  const filteredTrades = useMemo(() => {
    return trades
      .filter((t) => {
        if (subTab === 'pending') {
          if (t.status !== 'pending') return false;
        } else {
          if (t.status === 'pending') return false;
        }
        const mode = t.accountMode ?? 'live';
        if (accountFilter !== 'all' && mode !== accountFilter) return false;
        if (dateRange.fromMs !== null && t.openTime < dateRange.fromMs) return false;
        if (dateRange.toMs !== null && t.openTime > dateRange.toMs) return false;
        return true;
      })
      .sort((a, b) => b.openTime - a.openTime);
  }, [trades, subTab, accountFilter, dateRange]);

  const totalPages = Math.max(1, Math.ceil(filteredTrades.length / ITEMS_PER_PAGE));

  useEffect(() => {
    setPage((prev) => Math.min(Math.max(1, prev), totalPages));
  }, [totalPages]);

  const pageItems = useMemo(() => {
    const start = (page - 1) * ITEMS_PER_PAGE;
    return filteredTrades.slice(start, start + ITEMS_PER_PAGE);
  }, [filteredTrades, page]);

  const canPrev = page > 1;
  const canNext = page < totalPages;

  const dateRangeLabel = useMemo(() => {
    if (dateRange.fromMs === null && dateRange.toMs === null) return 'All time';
    const fromTxt = dateRange.fromMs !== null ? formatDotDate(dateRange.fromMs) : '...';
    const toTxt = dateRange.toMs !== null ? formatDotDate(dateRange.toMs) : '...';
    return `${fromTxt} - ${toTxt}`;
  }, [dateRange]);

  const accountFilterLabel =
    accountFilter === 'live'
      ? 'Live Account'
      : accountFilter === 'demo'
      ? 'Demo Account'
      : 'All Accounts';

  const applyDatePreset = (preset: 'all' | '1y' | '30d' | '7d' | 'today') => {
    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
    if (preset === 'all') {
      setDateRange({ fromMs: null, toMs: null });
    } else if (preset === 'today') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
      setDateRange({ fromMs: start, toMs: end });
    } else if (preset === '7d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6, 0, 0, 0, 0).getTime();
      setDateRange({ fromMs: start, toMs: end });
    } else if (preset === '30d') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 29, 0, 0, 0, 0).getTime();
      setDateRange({ fromMs: start, toMs: end });
    } else {
      const start = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();
      setDateRange({ fromMs: start, toMs: end });
    }
    setPage(1);
    setDateMenuOpen(false);
  };

  const handleExport = (format: 'csv' | 'json') => {
    setExportMenuOpen(false);
    const rows = filteredTrades.map((t) => {
      const pair = pairMap.get(t.pairId) ?? pairMap.get(t.symbol);
      const decimals = pair?.decimals ?? 5;
      const isWon = t.status === 'won';
      const profitVal = isWon ? Number((t.profit ?? (t.amount * t.payoutRate) / 100).toFixed(2)) : 0;
      return {
        id: t.id,
        account: (t.accountMode ?? 'live') === 'demo' ? 'Demo' : 'Live',
        asset: t.symbol,
        direction: t.direction === 'buy' ? 'CALL' : 'PUT',
        payoutPct: `${t.payoutRate}%`,
        openingQuote: formatPrice(t.entryPrice, decimals),
        openingTime: formatSlashDateTime(t.openTime),
        closingQuote: formatPrice(t.closePrice ?? t.triggerPrice, decimals),
        closingTime: formatSlashDateTime(t.expiryTime),
        ip: clientIp || '—',
        amount: t.amount.toFixed(2),
        profit: t.status === 'won' || t.status === 'lost' ? profitVal.toFixed(2) : t.status,
        status: t.status,
      };
    });

    let blob: Blob;
    let filename: string;
    if (format === 'json') {
      blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' });
      filename = `trades-${accountFilter}-${Date.now()}.json`;
    } else {
      const headers = [
        'ID',
        'Account',
        'Asset',
        'Direction',
        'Payout',
        'Opening Quote',
        'Opening Time',
        'Closing Quote',
        'Closing Time',
        'IP',
        'Amount',
        'Profit',
        'Status',
      ];
      const csvLines = [
        headers.join(','),
        ...rows.map((r) =>
          [
            r.id,
            r.account,
            `"${r.asset}"`,
            r.direction,
            r.payoutPct,
            r.openingQuote,
            `"${r.openingTime}"`,
            r.closingQuote,
            `"${r.closingTime}"`,
            r.ip,
            r.amount,
            r.profit,
            r.status,
          ].join(',')
        ),
      ];
      blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
      filename = `trades-${accountFilter}-${Date.now()}.csv`;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="flex-1 min-h-0 w-full h-full overflow-y-auto dark-scroll bg-[#1C1F2D] font-['Roboto',Arial,Helvetica,sans-serif] text-white">
      <div className="m-[6px] md:m-[10px] px-[10px] pt-[8px] pb-[12px] md:p-[10px] bg-[#212634] rounded-[6px] md:rounded-[4px] flex flex-col min-h-[calc(100%-12px)] md:min-h-[calc(100%-20px)]">
        {/* Top Sub-Navigation Header */}
        <div className="mb-[clamp(8px,1.4svh,12px)] md:mb-[20px] min-h-[46px] shrink-0">
          <SubNavHeader
            activeTab="trades"
            accountCurrency={accountCurrency}
            currencySymbol={currencySymbol}
            liveBalance={liveBalance}
            onSelectTab={onNavigateTab}
            onOpenExchangeCurrency={onOpenExchangeCurrency}
            showRightBalances={false}
          />
        </div>

        {/* Sub-Tabs: TRADE HISTORY / PENDING TRADES */}
        <div className="flex items-center justify-center md:justify-start gap-[2px] px-[4px] sm:px-[10px] border-b border-white/[0.08] mb-[clamp(12px,2svh,16px)] md:mb-[22px] shrink-0 select-none">
          <button
            type="button"
            onClick={() => {
              setSubTab('history');
              setPage(1);
            }}
            className={`px-[16px] sm:px-[22px] pb-[12px] md:pb-[13px] pt-[6px] text-[13px] md:text-[12px] font-bold tracking-[0.03em] md:tracking-[0.04em] uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'history'
                ? 'border-[#026FD3] md:border-[#0088F0] text-[#026FD3] md:text-[#0088F0]'
                : 'border-transparent text-[#7D859F] md:text-[#8E96B0] hover:text-white'
            }`}
          >
            Trade History
          </button>
          <button
            type="button"
            onClick={() => {
              setSubTab('pending');
              setPage(1);
            }}
            className={`px-[16px] sm:px-[22px] pb-[12px] md:pb-[13px] pt-[6px] text-[13px] md:text-[12px] font-bold tracking-[0.03em] md:tracking-[0.04em] uppercase border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              subTab === 'pending'
                ? 'border-[#026FD3] md:border-[#0088F0] text-[#026FD3] md:text-[#0088F0]'
                : 'border-transparent text-[#7D859F] md:text-[#8E96B0] hover:text-white'
            }`}
          >
            Pending Trades
          </button>
        </div>

        {/* Filters & Controls Row */}
        <div className="flex flex-col md:flex-row md:flex-wrap md:items-center justify-between gap-[clamp(11px,1.8svh,14px)] md:gap-[14px] px-[2px] sm:px-[10px] lg:px-[14px] mb-[clamp(8px,1.4svh,12px)] md:mb-[24px] shrink-0">
          {/* Left: Date Range + Account Type */}
          <div className="flex flex-col md:flex-row md:flex-wrap md:items-center gap-[clamp(11px,1.8svh,14px)] md:gap-[14px] w-full md:w-auto">
            {/* Date Range */}
            <div className="relative pt-[6px] w-full md:w-auto" ref={dateMenuRef}>
              <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                Date Range:
              </span>
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen(false);
                  setExportMenuOpen(false);
                  setDateMenuOpen((v) => !v);
                }}
                className={`w-full md:w-auto h-[46px] md:h-[44px] md:min-w-[218px] px-[14px] rounded-[6px] md:rounded-[4px] border bg-[#212634] flex items-center gap-[10px] text-[14px] md:text-[13.5px] font-normal text-white transition-colors cursor-pointer ${
                  dateMenuOpen ? 'border-[#026FD3] md:border-[#0088F0]' : 'border-[#4A5064] md:border-[#3E455C] hover:border-[#5E6680]'
                }`}
              >
                <Calendar className="w-[16px] h-[16px] md:w-[15px] md:h-[15px] text-[#7E869E] shrink-0" />
                <span className="tabular-nums whitespace-nowrap">{dateRangeLabel}</span>
              </button>

              {dateMenuOpen && (
                <div className="absolute left-0 right-0 md:right-auto top-[54px] md:w-[268px] p-[12px] rounded-[6px] bg-[#292F40] border border-[#3E455C] shadow-[0_18px_40px_rgba(0,0,0,0.65)] z-30">
                  <div className="grid grid-cols-2 gap-[6px] mb-[10px]">
                    {(
                      [
                        { id: '1y', label: 'Last 1 year' },
                        { id: '30d', label: 'Last 30 days' },
                        { id: '7d', label: 'Last 7 days' },
                        { id: 'today', label: 'Today' },
                        { id: 'all', label: 'All time' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyDatePreset(p.id)}
                        className="h-[30px] px-[8px] rounded-[4px] bg-[#333A4F] hover:bg-[#3F4862] text-[11.5px] font-medium text-[#DCE1EE] cursor-pointer text-left"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-[8px] pt-[8px] border-t border-white/[0.08]">
                    <label className="block">
                      <span className="block text-[10px] text-[#8E96B0] mb-[4px]">From</span>
                      <input
                        type="date"
                        value={dateRange.fromMs ? toInputDate(dateRange.fromMs) : ''}
                        onChange={(e) => {
                          setDateRange((prev) => ({
                            ...prev,
                            fromMs: parseInputDateStart(e.target.value),
                          }));
                          setPage(1);
                        }}
                        className="w-full h-[30px] px-[6px] rounded-[4px] bg-[#1C1F2D] border border-[#3E455C] text-[11px] text-white"
                      />
                    </label>
                    <label className="block">
                      <span className="block text-[10px] text-[#8E96B0] mb-[4px]">To</span>
                      <input
                        type="date"
                        value={dateRange.toMs ? toInputDate(dateRange.toMs) : ''}
                        onChange={(e) => {
                          setDateRange((prev) => ({
                            ...prev,
                            toMs: parseInputDateEnd(e.target.value),
                          }));
                          setPage(1);
                        }}
                        className="w-full h-[30px] px-[6px] rounded-[4px] bg-[#1C1F2D] border border-[#3E455C] text-[11px] text-white"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* Account Type */}
            <div className="relative pt-[6px] w-full md:w-auto" ref={accountMenuRef}>
              <span className="absolute left-[11px] top-0 px-[4px] bg-[#212634] text-[10.5px] font-normal text-[#7E869E] leading-none z-10">
                Account Type:
              </span>
              <button
                type="button"
                onClick={() => {
                  setDateMenuOpen(false);
                  setExportMenuOpen(false);
                  setAccountMenuOpen((v) => !v);
                }}
                className={`w-full md:w-auto h-[46px] md:h-[44px] md:min-w-[218px] px-[14px] rounded-[6px] md:rounded-[4px] border bg-[#212634] flex items-center justify-between gap-[12px] text-[14px] md:text-[13.5px] font-normal text-white transition-colors cursor-pointer ${
                  accountMenuOpen ? 'border-[#026FD3] md:border-[#0088F0]' : 'border-[#4A5064] md:border-[#3E455C] hover:border-[#5E6680]'
                }`}
              >
                <span className="whitespace-nowrap">{accountFilterLabel}</span>
                <ChevronDown
                  className={`w-[15px] h-[15px] text-[#8E96B0] shrink-0 transition-transform ${
                    accountMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {accountMenuOpen && (
                <div className="absolute left-0 right-0 top-[54px] rounded-[6px] bg-[#292F40] border border-[#3E455C] shadow-[0_18px_40px_rgba(0,0,0,0.65)] overflow-hidden z-30">
                  {(
                    [
                      { id: 'live', label: 'Live Account' },
                      { id: 'demo', label: 'Demo Account' },
                      { id: 'all', label: 'All Accounts' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setAccountFilter(opt.id);
                        setPage(1);
                        setAccountMenuOpen(false);
                      }}
                      className={`w-full h-[40px] px-[14px] text-left text-[13px] font-medium transition-colors cursor-pointer ${
                        accountFilter === opt.id
                          ? 'bg-[#363E56] text-white'
                          : 'text-[#C6CEE0] hover:bg-[#32394E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Export + Pagination (desktop); full-width Export button (mobile) */}
          <div className="flex items-center gap-[12px] w-full md:w-auto select-none">
            <div className="relative w-full md:w-auto" ref={exportMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setDateMenuOpen(false);
                  setAccountMenuOpen(false);
                  setExportMenuOpen((v) => !v);
                }}
                className="w-full md:w-auto h-[44px] md:h-[40px] px-[14px] rounded-[6px] bg-[#2D3346] hover:bg-[#384057] text-white md:text-[#DCE1EE] text-[14px] md:text-[13.5px] font-bold md:font-medium flex md:inline-flex items-center justify-between md:justify-start gap-[8px] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-[10px] md:gap-[8px]">
                  <ExternalLink className="w-[15px] h-[15px] md:hidden stroke-[2.2]" />
                  <Download className="hidden md:block w-[14px] h-[14px] stroke-[2.2]" />
                  <span>Export to</span>
                </span>
                <ChevronDown
                  className={`w-[15px] h-[15px] md:w-[13px] md:h-[13px] text-[#DCE1EE] md:text-[#9BA3BC] transition-transform ${
                    exportMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {exportMenuOpen && (
                <div className="absolute left-0 right-0 md:left-auto md:w-[140px] top-[50px] md:top-[46px] rounded-[6px] bg-[#292F40] border border-[#3E455C] shadow-[0_14px_30px_rgba(0,0,0,0.6)] overflow-hidden z-30">
                  <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="w-full h-[40px] md:h-[38px] px-[12px] text-left text-[13px] md:text-[12.5px] font-medium text-[#DCE1EE] hover:bg-[#363E56] cursor-pointer"
                  >
                    CSV (.csv)
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('json')}
                    className="w-full h-[40px] md:h-[38px] px-[12px] text-left text-[13px] md:text-[12.5px] font-medium text-[#DCE1EE] hover:bg-[#363E56] cursor-pointer border-t border-white/[0.06]"
                  >
                    JSON (.json)
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={!canPrev}
              onClick={() => canPrev && setPage((p) => p - 1)}
              className={`hidden md:flex h-[40px] px-[14px] rounded-[6px] bg-[#2D3346] items-center gap-[8px] text-[13.5px] font-normal transition-colors ${
                canPrev
                  ? 'text-white hover:bg-[#384057] cursor-pointer'
                  : 'text-[#6E768E] opacity-75 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                  canPrev ? 'bg-white/20 text-white' : 'bg-[#5A627A] text-[#2D3346]'
                }`}
              >
                <ChevronLeft className="w-[12px] h-[12px] stroke-[2.6]" />
              </span>
              <span>Prev</span>
            </button>

            <span className="hidden md:inline-block min-w-[34px] text-center text-[13.5px] font-normal text-white tabular-nums px-[2px]">
              {page}/{totalPages}
            </span>

            <button
              type="button"
              disabled={!canNext}
              onClick={() => canNext && setPage((p) => p + 1)}
              className={`hidden md:flex h-[40px] px-[14px] rounded-[6px] bg-[#2D3346] items-center gap-[8px] text-[13.5px] font-normal transition-colors ${
                canNext
                  ? 'text-white hover:bg-[#384057] cursor-pointer'
                  : 'text-[#6E768E] opacity-75 cursor-not-allowed'
              }`}
            >
              <span>Next</span>
              <span
                className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                  canNext ? 'bg-white/20 text-white' : 'bg-[#5A627A] text-[#2D3346]'
                }`}
              >
                <ChevronRight className="w-[12px] h-[12px] stroke-[2.6]" />
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Dotted-Leader Trade Cards (ZERO horizontal scroll, exact match to screenshot) */}
        <div className="md:hidden w-full flex-1 flex flex-col">
          {pageItems.length === 0 ? (
            <div className="min-h-[160px] flex items-center justify-center px-[8px] text-center text-[13px] font-normal text-[#7F88A3] border-b border-white/[0.08]">
              {subTab === 'pending'
                ? `No pending trades for ${accountFilterLabel}.`
                : `No trades found for ${accountFilterLabel} in the selected date range.`}
            </div>
          ) : (
            <div className="flex flex-col flex-1">
              {pageItems.map((trade) => {
                const pair = pairMap.get(trade.pairId) ?? pairMap.get(trade.symbol);
                const decimals = pair?.decimals ?? 5;
                const isBuy = trade.direction === 'buy';
                const isWon = trade.status === 'won';
                const isLost = trade.status === 'lost';
                const isOpen = trade.status === 'open';
                const isPending = trade.status === 'pending';
                const isDemo = (trade.accountMode ?? 'live') === 'demo';
                const profitValue = isWon
                  ? typeof trade.profit === 'number'
                    ? trade.profit
                    : Number(((trade.amount * trade.payoutRate) / 100).toFixed(2))
                  : 0;

                return (
                  <div
                    key={`mob-${trade.id}`}
                    className="px-[4px] py-[clamp(14px,2.2svh,18px)] border-b border-white/[0.08] last:border-b-0 flex flex-col gap-[clamp(7px,1.15svh,10px)]"
                  >
                    {/* Row 1: Asset + Profit */}
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex items-center gap-[8px] min-w-0">
                        {pair?.icon ? (
                          <img
                            src={pair.icon}
                            alt={trade.symbol}
                            className="w-[24px] h-[19px] object-contain shrink-0"
                          />
                        ) : (
                          <span className="w-[20px] h-[20px] rounded-full bg-[#323A52] shrink-0" />
                        )}
                        <span className="text-[15px] font-bold text-white truncate">
                          {trade.symbol}
                        </span>
                        {accountFilter === 'all' && (
                          <span
                            className={`text-[9px] font-bold px-[4px] py-[1px] rounded-[3px] shrink-0 ${
                              isDemo
                                ? 'bg-[#F5A623]/15 text-[#F5A623]'
                                : 'bg-[#0FAF59]/15 text-[#0FAF59]'
                            }`}
                          >
                            {isDemo ? 'DEMO' : 'LIVE'}
                          </span>
                        )}
                      </div>

                      <div className="shrink-0 tabular-nums whitespace-nowrap">
                        {isWon ? (
                          <span className="text-[15px] font-bold text-[#0FAF59]">
                            {formatAmount(profitValue, currencySymbol)}
                          </span>
                        ) : isLost ? (
                          <span className="text-[15px] font-bold text-[#DB4635]">
                            {formatAmount(0, currencySymbol)}
                          </span>
                        ) : isPending && onCancelPendingOrder ? (
                          <button
                            type="button"
                            onClick={() => onCancelPendingOrder(trade.id)}
                            className="h-[26px] px-[10px] rounded-[4px] bg-[#33394A] hover:bg-[#424A60] border border-[#454C61] text-[11.5px] font-medium text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-[13px] font-medium text-white">
                            {isOpen ? 'Open' : 'Pending'}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Trade ID + dotted leader + Payout % + Chart icon */}
                    <div className="flex items-end justify-between gap-2 min-w-0">
                      <span className="text-[12px] text-[#7E869E] tabular-nums truncate min-w-0">
                        {trade.id}
                      </span>
                      <span className="flex-1 min-w-[8px] border-b border-dotted border-[#3A4054] mb-[4px]" />
                      <div className="flex items-center gap-[6px] shrink-0">
                        <span className="text-[13px] font-medium text-white tabular-nums">
                          {trade.payoutRate}%
                        </span>
                        <button
                          type="button"
                          onClick={() => setSelectedTradeModal(trade)}
                          title="View trade chart"
                          className="text-white hover:text-[#2B99FF] transition-colors cursor-pointer flex items-center justify-center"
                        >
                          <MiniChartIcon />
                        </button>
                      </div>
                    </div>

                    {/* Row 3: Opening quote */}
                    <div className="flex items-end justify-between gap-2 text-[12.5px] min-w-0">
                      <span className="text-[#6D758C] shrink-0">Opening quote</span>
                      <span className="flex-1 min-w-[6px] border-b border-dotted border-[#3A4054] mb-[4px]" />
                      <span className="flex items-center gap-[7px] shrink-0 tabular-nums whitespace-nowrap">
                        <span className="text-white font-normal">
                          {formatPrice(trade.entryPrice, decimals)}
                        </span>
                        <span className="text-[#A8B0C6] text-[12px]">
                          {formatSlashDateTime(trade.openTime)}
                        </span>
                      </span>
                    </div>

                    {/* Row 4: Closing quote / Trigger price */}
                    <div className="flex items-end justify-between gap-2 text-[12.5px] min-w-0">
                      <span className="text-[#6D758C] shrink-0">
                        {subTab === 'pending' ? 'Trigger price' : 'Closing quote'}
                      </span>
                      <span className="flex-1 min-w-[6px] border-b border-dotted border-[#3A4054] mb-[4px]" />
                      <span className="flex items-center gap-[7px] shrink-0 tabular-nums whitespace-nowrap">
                        <span className="text-white font-normal">
                          {isPending
                            ? formatPrice(trade.triggerPrice ?? trade.entryPrice, decimals)
                            : isOpen
                            ? 'Open'
                            : formatPrice(trade.closePrice, decimals)}
                        </span>
                        <span className="text-[#A8B0C6] text-[12px]">
                          {formatSlashDateTime(trade.expiryTime)}
                        </span>
                      </span>
                    </div>

                    {/* Row 5: IP */}
                    <div className="flex items-end justify-between gap-2 text-[12.5px] min-w-0">
                      <span className="text-[#6D758C] shrink-0">IP</span>
                      <span className="flex-1 min-w-[6px] border-b border-dotted border-[#3A4054] mb-[4px]" />
                      <span className="flex items-center gap-[7px] shrink-0 tabular-nums whitespace-nowrap">
                        <CountryFlagDot country={locationCountry} />
                        <span className="text-white font-normal">{clientIp || '—'}</span>
                      </span>
                    </div>

                    {/* Row 6: Amount */}
                    <div className="flex items-end justify-between gap-2 text-[12.5px] min-w-0">
                      <span className="text-[#6D758C] shrink-0">Amount</span>
                      <span className="flex-1 min-w-[6px] border-b border-dotted border-[#3A4054] mb-[4px]" />
                      <span className="flex items-center gap-[7px] shrink-0 tabular-nums whitespace-nowrap">
                        <span
                          className={`w-[16px] h-[16px] rounded-full flex items-center justify-center shrink-0 ${
                            isBuy
                              ? 'bg-[#0FAF59]/20 text-[#0FAF59]'
                              : 'bg-[#DB4635]/20 text-[#DB4635]'
                          }`}
                        >
                          {isBuy ? (
                            <ArrowUp className="w-[10px] h-[10px] stroke-[2.8]" />
                          ) : (
                            <ArrowDown className="w-[10px] h-[10px] stroke-[2.8]" />
                          )}
                        </span>
                        <span className="text-[13.5px] font-bold text-white">
                          {formatAmount(trade.amount, currencySymbol)}
                        </span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Mobile Bottom Pagination Bar matching reference screenshot */}
          <div className="flex items-center justify-between gap-[12px] pt-[14px] mt-auto shrink-0 select-none">
            <button
              type="button"
              disabled={!canPrev}
              aria-label="Previous page"
              onClick={() => canPrev && setPage((p) => p - 1)}
              className={`flex-1 h-[40px] rounded-[6px] bg-[#2D3346] flex items-center justify-center transition-colors ${
                canPrev
                  ? 'hover:bg-[#384057] active:bg-[#3F4862] cursor-pointer'
                  : 'opacity-75 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-[20px] h-[20px] rounded-full flex items-center justify-center shrink-0 ${
                  canPrev ? 'bg-white text-[#2D3346]' : 'bg-[#636B82] text-[#2D3346]'
                }`}
              >
                <ChevronLeft className="w-[13px] h-[13px] stroke-[2.8]" />
              </span>
            </button>

            <span className="min-w-[36px] text-center text-[13.5px] font-medium text-white tabular-nums px-1">
              {page}/{totalPages}
            </span>

            <button
              type="button"
              disabled={!canNext}
              aria-label="Next page"
              onClick={() => canNext && setPage((p) => p + 1)}
              className={`flex-1 h-[40px] rounded-[6px] bg-[#2D3346] flex items-center justify-center transition-colors ${
                canNext
                  ? 'hover:bg-[#384057] active:bg-[#3F4862] cursor-pointer'
                  : 'opacity-75 cursor-not-allowed'
              }`}
            >
              <span
                className={`w-[20px] h-[20px] rounded-full flex items-center justify-center shrink-0 ${
                  canNext ? 'bg-white text-[#2D3346]' : 'bg-[#636B82] text-[#2D3346]'
                }`}
              >
                <ChevronRight className="w-[13px] h-[13px] stroke-[2.8]" />
              </span>
            </button>
          </div>
        </div>

        {/* Desktop Trades Table (unchanged) */}
        <div className="hidden md:block w-full overflow-x-auto dark-scroll pb-[14px]">
          <div className="min-w-[1040px] w-full">
            {/* Header Row */}
            <div className="grid grid-cols-[minmax(155px,1.25fr)_minmax(240px,1.9fr)_minmax(56px,0.45fr)_minmax(145px,1.15fr)_minmax(145px,1.15fr)_minmax(135px,1.05fr)_minmax(118px,0.9fr)_minmax(100px,0.75fr)] items-center gap-x-[10px] px-[12px] sm:px-[16px] lg:px-[22px] pb-[14px] border-b border-white/[0.06] text-[12px] font-normal text-[#848CA6]">
              <span className="text-left">Asset</span>
              <span className="text-left">Info</span>
              <span className="text-left">Chart</span>
              <span className="text-left">Opening quote</span>
              <span className="text-left">
                {subTab === 'pending' ? 'Trigger price' : 'Closing quote'}
              </span>
              <span className="text-left">IP</span>
              <span className="text-left">Amount</span>
              <span className="text-right">Profit</span>
            </div>

            {/* Rows */}
            {pageItems.length === 0 ? (
              <div className="min-h-[190px] flex items-center justify-center px-[16px] text-[13px] font-normal text-[#7F88A3] border-b border-white/[0.06]">
                {subTab === 'pending'
                  ? `No pending trades for ${accountFilterLabel}.`
                  : `No trades found for ${accountFilterLabel} in the selected date range.`}
              </div>
            ) : (
              <div>
                {pageItems.map((trade) => {
                  const pair = pairMap.get(trade.pairId) ?? pairMap.get(trade.symbol);
                  const decimals = pair?.decimals ?? 5;
                  const isBuy = trade.direction === 'buy';
                  const isWon = trade.status === 'won';
                  const isLost = trade.status === 'lost';
                  const isOpen = trade.status === 'open';
                  const isPending = trade.status === 'pending';
                  const isDemo = (trade.accountMode ?? 'live') === 'demo';
                  const profitValue = isWon
                    ? typeof trade.profit === 'number'
                      ? trade.profit
                      : Number(((trade.amount * trade.payoutRate) / 100).toFixed(2))
                    : 0;

                  return (
                    <div
                      key={trade.id}
                      className="grid grid-cols-[minmax(155px,1.25fr)_minmax(240px,1.9fr)_minmax(56px,0.45fr)_minmax(145px,1.15fr)_minmax(145px,1.15fr)_minmax(135px,1.05fr)_minmax(118px,0.9fr)_minmax(100px,0.75fr)] items-center gap-x-[10px] px-[12px] sm:px-[16px] lg:px-[22px] py-[14px] border-b border-white/[0.06] hover:bg-[#272D3D]/60 transition-colors text-[13px]"
                    >
                      {/* Asset */}
                      <div className="flex items-center gap-[9px] min-w-0">
                        {pair?.icon ? (
                          <img
                            src={pair.icon}
                            alt={trade.symbol}
                            className="w-[24px] h-[20px] object-contain shrink-0"
                          />
                        ) : (
                          <span className="w-[22px] h-[22px] rounded-full bg-[#323A52] shrink-0" />
                        )}
                        <div className="min-w-0 flex items-center gap-[6px]">
                          <span className="font-bold text-white truncate">{trade.symbol}</span>
                          {accountFilter === 'all' && (
                            <span
                              className={`text-[9.5px] font-bold px-[5px] py-[1px] rounded-[3px] shrink-0 ${
                                isDemo
                                  ? 'bg-[#F5A623]/15 text-[#F5A623]'
                                  : 'bg-[#0FAF59]/15 text-[#0FAF59]'
                              }`}
                            >
                              {isDemo ? 'DEMO' : 'LIVE'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Info */}
                      <div className="min-w-0 pr-2">
                        <div className="text-[12.5px] font-medium text-[#DCE1EE] leading-tight">
                          {trade.payoutRate}%
                        </div>
                        <div
                          className="text-[11px] font-normal text-[#8E96B0] tabular-nums truncate mt-[3px]"
                          title={trade.id}
                        >
                          {trade.id}
                        </div>
                      </div>

                      {/* Chart */}
                      <div className="flex items-center">
                        <button
                          type="button"
                          onClick={() => setSelectedTradeModal(trade)}
                          title="View trade chart"
                          className="w-[30px] h-[28px] rounded-[4px] flex items-center justify-center text-[#DCE1EE] hover:text-white hover:bg-[#323A52] transition-colors cursor-pointer"
                        >
                          <MiniChartIcon />
                        </button>
                      </div>

                      {/* Opening quote */}
                      <div className="min-w-0 tabular-nums">
                        <div className="text-[12.5px] font-medium text-[#DCE1EE] leading-tight">
                          {formatPrice(trade.entryPrice, decimals)}
                        </div>
                        <div className="text-[11px] text-[#8E96B0] mt-[3px]">
                          {formatSlashDateTime(trade.openTime)}
                        </div>
                      </div>

                      {/* Closing quote / Trigger price */}
                      <div className="min-w-0 tabular-nums">
                        <div className="text-[12.5px] font-medium text-[#DCE1EE] leading-tight">
                          {isPending
                            ? formatPrice(trade.triggerPrice ?? trade.entryPrice, decimals)
                            : isOpen
                            ? 'Open'
                            : formatPrice(trade.closePrice, decimals)}
                        </div>
                        <div className="text-[11px] text-[#8E96B0] mt-[3px]">
                          {formatSlashDateTime(trade.expiryTime)}
                        </div>
                      </div>

                      {/* IP */}
                      <div className="flex items-center gap-[8px] min-w-0 tabular-nums">
                        <CountryFlagDot country={locationCountry} />
                        <span className="text-[12.5px] text-[#DCE1EE] truncate">
                          {clientIp || '—'}
                        </span>
                      </div>

                      {/* Amount */}
                      <div className="flex items-center gap-[8px] whitespace-nowrap">
                        <span
                          className={`w-[17px] h-[17px] rounded-full flex items-center justify-center shrink-0 ${
                            isBuy
                              ? 'bg-[#0FAF59]/20 text-[#0FAF59]'
                              : 'bg-[#FF6251]/20 text-[#FF6251]'
                          }`}
                        >
                          {isBuy ? (
                            <ArrowUp className="w-[10.5px] h-[10.5px] stroke-[2.6]" />
                          ) : (
                            <ArrowDown className="w-[10.5px] h-[10.5px] stroke-[2.6]" />
                          )}
                        </span>
                        <span className="text-[13px] font-bold text-white tabular-nums">
                          {formatAmount(trade.amount, currencySymbol)}
                        </span>
                      </div>

                      {/* Profit */}
                      <div className="text-right whitespace-nowrap tabular-nums">
                        {isWon ? (
                          <span className="text-[13px] font-semibold text-[#0FAF59]">
                            {formatAmount(profitValue, currencySymbol)}
                          </span>
                        ) : isLost ? (
                          <span className="text-[13px] font-semibold text-[#FF6251]">
                            {formatAmount(0, currencySymbol)}
                          </span>
                        ) : isPending && onCancelPendingOrder ? (
                          <button
                            type="button"
                            onClick={() => onCancelPendingOrder(trade.id)}
                            className="h-[26px] px-[10px] rounded-[4px] bg-[#33394A] hover:bg-[#424A60] border border-[#454C61] text-[11.5px] font-medium text-white cursor-pointer"
                          >
                            Cancel
                          </button>
                        ) : (
                          <span className="text-[12.5px] font-medium text-[#F5B041]">
                            {isOpen ? 'Open' : 'Pending'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Trade Snapshot Modal (Chart Icon click) */}
      {selectedTradeModal && (() => {
        const pair = pairMap.get(selectedTradeModal.pairId) ?? pairMap.get(selectedTradeModal.symbol);
        const decimals = pair?.decimals ?? 5;
        const pts =
          selectedTradeModal.priceHistory && selectedTradeModal.priceHistory.length >= 2
            ? selectedTradeModal.priceHistory
            : [selectedTradeModal.entryPrice, selectedTradeModal.closePrice ?? selectedTradeModal.entryPrice];
        const minP = Math.min(...pts);
        const maxP = Math.max(...pts);
        const span = maxP - minP || Math.max(0.0001, Math.abs(minP) * 0.0002);
        const pathD = pts
          .map((p, idx) => {
            const x = 12 + (idx / Math.max(1, pts.length - 1)) * 336;
            const y = 112 - ((p - minP) / span) * 88;
            return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(' ');
        const isWon = selectedTradeModal.status === 'won';
        const isLost = selectedTradeModal.status === 'lost';
        const profitVal = isWon
          ? selectedTradeModal.profit ??
            Number(((selectedTradeModal.amount * selectedTradeModal.payoutRate) / 100).toFixed(2))
          : 0;

        return (
          <div
            className="fixed inset-0 z-[120] bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setSelectedTradeModal(null)}
          >
            <div
              className="w-full max-w-[440px] rounded-[8px] bg-[#212634] border border-[#384057] shadow-[0_24px_60px_rgba(0,0,0,0.7)] overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 border-b border-white/[0.08] flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  {pair?.icon && (
                    <img src={pair.icon} alt={selectedTradeModal.symbol} className="w-6 h-5 object-contain" />
                  )}
                  <div>
                    <div className="text-[14px] font-bold text-white">
                      {selectedTradeModal.symbol}
                    </div>
                    <div className="text-[10.5px] text-[#8E96B0] tabular-nums">
                      {(selectedTradeModal.accountMode ?? 'live') === 'demo' ? 'Demo' : 'Live'} •{' '}
                      {selectedTradeModal.direction === 'buy' ? 'UP (Call)' : 'DOWN (Put)'} •{' '}
                      {selectedTradeModal.payoutRate}%
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTradeModal(null)}
                  className="w-7 h-7 rounded-[5px] bg-[#2D3346] hover:bg-[#3A425A] text-[#C8D0E4] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-4">
                <div className="rounded-[6px] bg-[#181C28] border border-white/[0.06] p-2 mb-3">
                  <svg viewBox="0 0 360 130" className="w-full h-[130px]">
                    <path
                      d={pathD}
                      fill="none"
                      stroke={isWon ? '#0FAF59' : isLost ? '#FF6251' : '#0088F0'}
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-[12px] mb-4">
                  <div className="p-2.5 rounded-[5px] bg-[#1C2130]">
                    <div className="text-[10.5px] text-[#8E96B0]">Opening quote</div>
                    <div className="font-semibold text-white tabular-nums mt-0.5">
                      {formatPrice(selectedTradeModal.entryPrice, decimals)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[5px] bg-[#1C2130]">
                    <div className="text-[10.5px] text-[#8E96B0]">Closing quote</div>
                    <div className="font-semibold text-white tabular-nums mt-0.5">
                      {formatPrice(selectedTradeModal.closePrice, decimals)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[5px] bg-[#1C2130]">
                    <div className="text-[10.5px] text-[#8E96B0]">Amount</div>
                    <div className="font-bold text-white tabular-nums mt-0.5">
                      {formatAmount(selectedTradeModal.amount, currencySymbol)}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-[5px] bg-[#1C2130]">
                    <div className="text-[10.5px] text-[#8E96B0]">Profit</div>
                    <div
                      className={`font-bold tabular-nums mt-0.5 ${
                        isWon ? 'text-[#0FAF59]' : isLost ? 'text-[#FF6251]' : 'text-[#F5B041]'
                      }`}
                    >
                      {isWon
                        ? formatAmount(profitVal, currencySymbol)
                        : isLost
                        ? formatAmount(0, currencySymbol)
                        : selectedTradeModal.status}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onOpenPairChart(selectedTradeModal.pairId);
                    setSelectedTradeModal(null);
                  }}
                  className="w-full h-[38px] rounded-[5px] bg-[#0088F0] hover:bg-[#1997FA] text-white text-[13px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Open live chart</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
