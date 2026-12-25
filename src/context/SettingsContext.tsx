import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { LanguageCode, PlatformSettings } from '../types/trading';

export const UP_TREND_COLORS = [
  '#35CB01',
  '#0FAF59',
  '#00C3FF',
  '#7BFFF7',
  '#FFFFFF',
] as const;

export const DOWN_TREND_COLORS = [
  '#FF6251',
  '#DB4635',
  '#FFC24D',
  '#E271FF',
  '#000000',
] as const;

export interface TimezoneOption {
  offsetMin: number;
  label: string;
  display: string;
}

export const TIMEZONE_OPTIONS: TimezoneOption[] = [
  { offsetMin: -660, display: '(UTC-11:00)', label: '(UTC-11:00) Midway / Samoa' },
  { offsetMin: -600, display: '(UTC-10:00)', label: '(UTC-10:00) Honolulu / Hawaii' },
  { offsetMin: -540, display: '(UTC-09:00)', label: '(UTC-09:00) Anchorage / Alaska' },
  { offsetMin: -480, display: '(UTC-08:00)', label: '(UTC-08:00) Los Angeles / PST' },
  { offsetMin: -420, display: '(UTC-07:00)', label: '(UTC-07:00) Denver / MST' },
  { offsetMin: -360, display: '(UTC-06:00)', label: '(UTC-06:00) Chicago / Mexico City' },
  { offsetMin: -300, display: '(UTC-05:00)', label: '(UTC-05:00) New York / EST' },
  { offsetMin: -240, display: '(UTC-04:00)', label: '(UTC-04:00) Santiago / Atlantic' },
  { offsetMin: -180, display: '(UTC-03:00)', label: '(UTC-03:00) São Paulo / Buenos Aires' },
  { offsetMin: -60, display: '(UTC-01:00)', label: '(UTC-01:00) Azores' },
  { offsetMin: 0, display: '(UTC+00:00)', label: '(UTC+00:00)' },
  { offsetMin: 60, display: '(UTC+01:00)', label: '(UTC+01:00) Berlin / Paris / Madrid' },
  { offsetMin: 120, display: '(UTC+02:00)', label: '(UTC+02:00) Cairo / Johannesburg / Kyiv' },
  { offsetMin: 180, display: '(UTC+03:00)', label: '(UTC+03:00) Moscow / Istanbul / Riyadh' },
  { offsetMin: 210, display: '(UTC+03:30)', label: '(UTC+03:30) Tehran' },
  { offsetMin: 240, display: '(UTC+04:00)', label: '(UTC+04:00) Dubai / Baku' },
  { offsetMin: 270, display: '(UTC+04:30)', label: '(UTC+04:30) Kabul' },
  { offsetMin: 300, display: '(UTC+05:00)', label: '(UTC+05:00) Karachi / Tashkent' },
  { offsetMin: 330, display: '(UTC+05:30)', label: '(UTC+05:30) Mumbai / New Delhi' },
  { offsetMin: 345, display: '(UTC+05:45)', label: '(UTC+05:45) Kathmandu' },
  { offsetMin: 360, display: '(UTC+06:00)', label: '(UTC+06:00) Dhaka / Almaty' },
  { offsetMin: 390, display: '(UTC+06:30)', label: '(UTC+06:30) Yangon' },
  { offsetMin: 420, display: '(UTC+07:00)', label: '(UTC+07:00) Jakarta / Bangkok / Hanoi' },
  { offsetMin: 480, display: '(UTC+08:00)', label: '(UTC+08:00) Singapore / Kuala Lumpur / Beijing' },
  { offsetMin: 540, display: '(UTC+09:00)', label: '(UTC+09:00) Tokyo / Seoul' },
  { offsetMin: 600, display: '(UTC+10:00)', label: '(UTC+10:00) Sydney / Melbourne' },
  { offsetMin: 720, display: '(UTC+12:00)', label: '(UTC+12:00) Auckland / Fiji' },
];

export interface LanguageOption {
  code: LanguageCode;
  name: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', name: 'English' },
  { code: 'bn', name: 'বাংলা' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'es', name: 'Español' },
  { code: 'pt', name: 'Português' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'ru', name: 'Русский' },
  { code: 'ar', name: 'العربية' },
  { code: 'tr', name: 'Türkçe' },
  { code: 'vi', name: 'Tiếng Việt' },
];

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  language: 'en',
  timezoneOffsetMin: 360,
  theme: 'night',
  gridOpacity: 8,
  autoScrolling: true,
  oneClickTrade: true,
  performanceMode: true,
  shortOrderLabel: true,
  hideTradeResults: false,
  skipSignalConfirmation: false,
  upCandleColor: '#0FAF59',
  downCandleColor: '#DB4635',
  chartBackgroundImage: null,
  chartBackgroundName: null,
  chartBackgroundOpacity: 35,
};

const STORAGE_KEY = 'qx_platform_settings_v2';
const LEGACY_STORAGE_KEY = 'qx_platform_settings_v1';
const SHORT_ORDER_MIGRATION_KEY = 'qx_short_order_default_on_v1';
const BG_IDB_NAME = 'qx_platform_media_v1';
const BG_IDB_STORE = 'assets';
const BG_IDB_KEY = 'chartBackgroundImage';

function openBgDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(BG_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(BG_IDB_STORE)) {
          db.createObjectStore(BG_IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function saveBgImageToIdb(dataUrl: string | null): Promise<void> {
  const db = await openBgDb();
  if (!db) return;
  try {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(BG_IDB_STORE, 'readwrite');
      const store = tx.objectStore(BG_IDB_STORE);
      if (dataUrl) {
        store.put(dataUrl, BG_IDB_KEY);
      } else {
        store.delete(BG_IDB_KEY);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // Ignore IDB errors
  } finally {
    db.close();
  }
}

async function loadBgImageFromIdb(): Promise<string | null> {
  const db = await openBgDb();
  if (!db) return null;
  try {
    return await new Promise<string | null>((resolve) => {
      const tx = db.transaction(BG_IDB_STORE, 'readonly');
      const req = tx.objectStore(BG_IDB_STORE).get(BG_IDB_KEY);
      req.onsuccess = () => resolve(typeof req.result === 'string' ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  } finally {
    db.close();
  }
}

// Timezone formatting utilities (shift UTC milliseconds by timezoneOffsetMin)
export function getTzLabel(offsetMin: number): string {
  if (offsetMin === 0) return 'UTC';
  const sign = offsetMin >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMin);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return m === 0 ? `UTC${sign}${h}` : `UTC${sign}${h}:${String(m).padStart(2, '0')}`;
}

export function formatTzHms(utcMs: number, offsetMin: number): string {
  const d = new Date(utcMs + offsetMin * 60_000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function formatTzHm(utcMs: number, offsetMin: number): string {
  const d = new Date(utcMs + offsetMin * 60_000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatTzFullTimestamp(utcMs: number, offsetMin: number): string {
  const d = new Date(utcMs + offsetMin * 60_000);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const min = String(d.getUTCMinutes()).padStart(2, '0');
  const ss = String(d.getUTCSeconds()).padStart(2, '0');
  const mmm = String(d.getUTCMilliseconds()).padStart(3, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}.${mmm}`;
}

const MONTH_NAMES_EN = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
];

export function formatTzDateGroup(utcMs: number, offsetMin: number): string {
  const d = new Date(utcMs + offsetMin * 60_000);
  return `${d.getUTCDate()} ${MONTH_NAMES_EN[d.getUTCMonth()]}`;
}

// Comprehensive UI translations for full website localization
const EN_DICT = {
  // Header
  webTradingPlatform: 'WEB TRADING PLATFORM',
  liveAccount: 'LIVE ACCOUNT',
  demoAccount: 'DEMO ACCOUNT',
  liveAccountTitle: 'Live Account',
  demoAccountTitle: 'Demo Account',
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  standardLabel: 'STANDARD:',
  currencyLabel: 'Currency:',
  change: 'CHANGE',
  setLimit: 'SET LIMIT',
  editLimit: 'EDIT LIMIT',
  limitNotSet: 'The daily limit is not set',
  payments: 'Payments',
  transactions: 'Transactions',
  trades: 'Trades',
  tradesTab: 'Trades',
  orders: 'Orders',
  myAccount: 'My account',
  aboutUs: 'About us',
  logout: 'Logout',

  // Sidebar
  navTrade: 'TRADE',
  navSupport: 'SUPPORT',
  navAccount: 'ACCOUNT',
  navTournaments: 'TOURNAMENTS',
  navMarket: 'MARKET',
  navMore: 'MORE',
  navJoinUs: 'JOIN US',
  navHelp: 'Help',

  // Right Trade Panel
  pendingTrade: 'PENDING TRADE',
  timeLabel: 'Time',
  timerLabel: 'Timer',
  switchTime: 'SWITCH TIME',
  switchLabel: 'SWITCH',
  investment: 'Investment',
  payout: 'Payout',
  buy: 'Buy',
  sell: 'Sell',
  noActiveOrders: 'No active orders',
  noTradesYet: 'No trades yet',
  orderId: 'ID:',
  tradePair: 'Trade Pair:',
  openPrice: 'Open Price:',
  closePrice: 'Close Price:',
  currentPrice: 'Current Price:',
  openTime: 'Open time:',
  closeTime: 'Close Time:',
  duration: 'Duration:',
  pendingBadge: 'PENDING',

  // Chart
  pairInformation: 'PAIR INFORMATION',
  beginningOfTrade: 'Beginning of trade',
  endOfTrade: 'End of trade',
  backToLive: 'Back to live',

  // Settings Panel
  settingsTitle: 'Settings',
  languageLabel: 'Language',
  timezoneLabel: 'Timezone',
  templateSection: 'TEMPLATE',
  lightMode: 'Light Mode',
  twilightMode: 'Twilight',
  fullNightMode: 'Full Night',
  platformSection: 'PLATFORM',
  gridsOpacity: "Grid's opacity",
  autoScrolling: 'Auto-scrolling',
  autoScrollingDesc: 'Automatic graphic scrolling',
  oneClickTrade: '1-click trade',
  oneClickTradeDesc: 'Open trades without confirmation',
  performanceMode: 'Perfomance Mode',
  performanceModeDesc: 'Use optimized rendering for chart and candles',
  shortOrderLabel: 'Short order label',
  shortOrderLabelDesc: 'Use short order element mode',
  hideTradeResults: 'Hide trade results',
  hideTradeResultsDesc: 'Use hide trade results mode',
  skipSignalConfirm: 'Skip confirmation for signals trades',
  skipSignalConfirmDesc: 'Place trade without modal window confirmation',
  graphColorsSection: 'GRAPH COLORS',
  upTrend: 'Up Trend',
  downTrend: 'Down Trend',
  backgroundSection: 'BACKGROUND',
  chooseFile: 'Choose file',
  maxSize2Mb: '(Max size — 2 Mb)',
  backgroundOpacity: 'Background opacity',
  removeBg: 'Remove',

  // Confirm dialogs
  confirmTradeTitle: 'Confirm Trade',
  confirmSignalTitle: 'Confirm Signal Trade',
  directionLabel: 'Direction',
  confirmBtn: 'Confirm',
  cancelBtn: 'Cancel',

  // Slide panels
  helpTitle: 'Help',
  moreTitle: 'More',
  analyticsTitle: 'Analytics',
  topTitle: 'TOP',
  signalsTitle: 'Signals',
  leaderboardTitle: 'Leader Board',
  ofTheDay: 'of the Day',
  tradingSignalsTitle: 'Trading Signals',
  placeTrade: 'Place Trade',
  tradePlaced: 'Trade Placed (5m)',
  close: 'Close',
};

export type TranslationKey = keyof typeof EN_DICT;

const TRANSLATIONS: Record<LanguageCode, Partial<Record<TranslationKey, string>>> = {
  en: EN_DICT,
  bn: {
    webTradingPlatform: 'ওয়েব ট্রেডিং প্ল্যাটফর্ম',
    liveAccount: 'লাইভ অ্যাকাউন্ট',
    demoAccount: 'ডেমো অ্যাকাউন্ট',
    liveAccountTitle: 'লাইভ অ্যাকাউন্ট',
    demoAccountTitle: 'ডেমো অ্যাকাউন্ট',
    deposit: 'ডিপোজিট',
    withdrawal: 'উইথড্র',
    standardLabel: 'স্ট্যান্ডার্ড:',
    currencyLabel: 'কারেন্সি:',
    change: 'পরিবর্তন',
    setLimit: 'লিমিট সেট করুন',
    editLimit: 'লিমিট এডিট করুন',
    limitNotSet: 'দৈনিক লিমিট সেট করা নেই',
    payments: 'পেমেন্ট',
    transactions: 'লেনদেন',
    trades: 'ট্রেডস',
    tradesTab: 'ট্রেডস',
    orders: 'অর্ডারস',
    myAccount: 'আমার অ্যাকাউন্ট',
    aboutUs: 'আমাদের সম্পর্কে',
    logout: 'লগআউট',
    navTrade: 'ট্রেড',
    navSupport: 'সাপোর্ট',
    navAccount: 'অ্যাকাউন্ট',
    navTournaments: 'টুর্নামেন্ট',
    navMarket: 'মার্কেট',
    navMore: 'আরও',
    navJoinUs: 'যোগ দিন',
    navHelp: 'সাহায্য',
    pendingTrade: 'পেন্ডিং ট্রেড',
    timeLabel: 'সময়',
    timerLabel: 'টাইমার',
    switchTime: 'সময় বদলান',
    switchLabel: 'সুইচ',
    investment: 'বিনিয়োগ',
    payout: 'পেআউট',
    buy: 'বাই (উপরে)',
    sell: 'সেল (নিচে)',
    noActiveOrders: 'কোনো অ্যাক্টিভ অর্ডার নেই',
    noTradesYet: 'এখনো কোনো ট্রেড নেই',
    orderId: 'আইডি:',
    tradePair: 'ট্রেড পেয়ার:',
    openPrice: 'ওপেন প্রাইস:',
    closePrice: 'ক্লোজ প্রাইস:',
    currentPrice: 'বর্তমান প্রাইস:',
    openTime: 'ওপেন সময়:',
    closeTime: 'ক্লোজ সময়:',
    duration: 'সময়কাল:',
    pendingBadge: 'পেন্ডিং',
    pairInformation: 'পেয়ার তথ্য',
    beginningOfTrade: 'ট্রেডের শুরু',
    endOfTrade: 'ট্রেডের শেষ',
    backToLive: 'লাইভে ফিরুন',
    settingsTitle: 'সেটিংস',
    languageLabel: 'ভাষা',
    timezoneLabel: 'টাইম জোন',
    templateSection: 'থিম মোড',
    lightMode: 'লাইট মোড',
    twilightMode: 'টোয়াইলাইট',
    fullNightMode: 'ফুল নাইট',
    platformSection: 'প্ল্যাটফর্ম',
    gridsOpacity: 'গ্রিডের অপাসিটি',
    autoScrolling: 'অটো-স্ক্রলিং',
    autoScrollingDesc: 'স্বয়ংক্রিয় গ্রাফিক স্ক্রলিং',
    oneClickTrade: '১-ক্লিক ট্রেড',
    oneClickTradeDesc: 'কনফার্মেশন ছাড়াই ট্রেড ওপেন',
    performanceMode: 'পারফরম্যান্স মোড',
    performanceModeDesc: 'চার্ট ও ক্যান্ডেলের দ্রুত রেন্ডারিং',
    shortOrderLabel: 'শর্ট অর্ডার লেবেল',
    shortOrderLabelDesc: 'সংক্ষিপ্ত অর্ডার ভিউ ব্যবহার করুন',
    hideTradeResults: 'ট্রেড রেজাল্ট লুকান',
    hideTradeResultsDesc: 'ট্রেডের লাভ/ক্ষতির ফলাফল গোপন রাখুন',
    skipSignalConfirm: 'সিগন্যাল ট্রেডে কনফার্মেশন বাদ দিন',
    skipSignalConfirmDesc: 'মডাল ছাড়াই সরাসরি সিগন্যাল ট্রেড করুন',
    graphColorsSection: 'গ্রাফের রঙ',
    upTrend: 'আপ ট্রেন্ড',
    downTrend: 'ডাউন ট্রেন্ড',
    backgroundSection: 'ব্যাকগ্রাউন্ড',
    chooseFile: 'ফাইল বেছে নিন',
    maxSize2Mb: '(সর্বোচ্চ ২ মেগাবাইট)',
    backgroundOpacity: 'ইমেজ অপাসিটি',
    removeBg: 'মুছুন',
    confirmTradeTitle: 'ট্রেড কনফার্ম করুন',
    confirmSignalTitle: 'সিগন্যাল ট্রেড কনফার্ম করুন',
    directionLabel: 'দিক',
    confirmBtn: 'কনফার্ম',
    cancelBtn: 'বাতিল',
    helpTitle: 'সাহায্য',
    moreTitle: 'আরও',
    analyticsTitle: 'অ্যানালিটিক্স',
    topTitle: 'টপ',
    signalsTitle: 'সিগন্যালস',
    leaderboardTitle: 'লিডার বোর্ড',
    ofTheDay: 'আজকের সেরা',
    tradingSignalsTitle: 'ট্রেডিং সিগন্যাল',
    placeTrade: 'ট্রেড করুন',
    tradePlaced: 'ট্রেড প্লেস হয়েছে (৫মি)',
    close: 'বন্ধ করুন',
  },
  hi: {
    webTradingPlatform: 'वेब ट्रेडिंग प्लेटफॉर्म',
    liveAccount: 'लाइव अकाउंट',
    demoAccount: 'डेमो अकाउंट',
    deposit: 'डिपॉजिट',
    withdrawal: 'निकासी',
    trades: 'ट्रेड्स',
    orders: 'ऑर्डर',
    navTrade: 'ट्रेड',
    navSupport: 'सपोर्ट',
    navAccount: 'अकाउंट',
    navTournaments: 'टूर्नामेंट',
    navMarket: 'मार्केट',
    navMore: 'अधिक',
    navJoinUs: 'जुड़ें',
    navHelp: 'मदद',
    pendingTrade: 'पेंडिंग ट्रेड',
    timeLabel: 'समय',
    investment: 'निवेश',
    payout: 'पेआउट',
    buy: 'खरीदें',
    sell: 'बेचें',
    pairInformation: 'पेयर जानकारी',
    beginningOfTrade: 'ट्रेड की शुरुआत',
    endOfTrade: 'ट्रेड का अंत',
    settingsTitle: 'सेटिंग्स',
    languageLabel: 'भाषा',
    timezoneLabel: 'टाइमज़ोन',
    templateSection: 'टेम्पलेट',
    lightMode: 'लाइट मोड',
    twilightMode: 'ट्विलाइट',
    fullNightMode: 'फुल नाइट',
    platformSection: 'प्लेटफॉर्म',
    gridsOpacity: 'ग्रिड अपारदर्शिता',
    autoScrolling: 'ऑटो-स्क्रॉलिंग',
    oneClickTrade: '1-क्लिक ट्रेड',
    performanceMode: 'परफॉर्मेंस मोड',
    shortOrderLabel: 'शॉर्ट ऑर्डर लेबल',
    hideTradeResults: 'ट्रेड परिणाम छुपाएं',
    skipSignalConfirm: 'सिग्नल ट्रेड कन्फर्मेशन छोड़ें',
    graphColorsSection: 'ग्राफ रंग',
    upTrend: 'अप ट्रेंड',
    downTrend: 'डाउन ट्रेंड',
    backgroundSection: 'बैकग्राउंड',
    chooseFile: 'फ़ाइल चुनें',
    backgroundOpacity: 'बैकग्राउंड अपारदर्शिता',
    confirmTradeTitle: 'ट्रेड की पुष्टि करें',
    confirmBtn: 'पुष्टि करें',
    cancelBtn: 'रद्द करें',
  },
  es: {
    webTradingPlatform: 'PLATAFORMA DE TRADING WEB',
    liveAccount: 'CUENTA REAL',
    demoAccount: 'CUENTA DEMO',
    deposit: 'Depósito',
    withdrawal: 'Retiro',
    trades: 'Operaciones',
    orders: 'Órdenes',
    navTrade: 'OPERAR',
    navSupport: 'SOPORTE',
    navAccount: 'CUENTA',
    navTournaments: 'TORNEOS',
    navMarket: 'MERCADO',
    navMore: 'MÁS',
    navJoinUs: 'ÚNETE',
    navHelp: 'Ayuda',
    pendingTrade: 'OPERACIÓN PENDIENTE',
    timeLabel: 'Tiempo',
    investment: 'Inversión',
    payout: 'Pago',
    buy: 'Subir',
    sell: 'Bajar',
    pairInformation: 'INFORMACIÓN DEL PAR',
    beginningOfTrade: 'Inicio de operación',
    endOfTrade: 'Fin de operación',
    settingsTitle: 'Ajustes',
    languageLabel: 'Idioma',
    timezoneLabel: 'Zona horaria',
    templateSection: 'PLANTILLA',
    lightMode: 'Modo Claro',
    twilightMode: 'Crepúsculo',
    fullNightMode: 'Noche Completa',
    platformSection: 'PLATAFORMA',
    gridsOpacity: 'Opacidad de cuadrícula',
    autoScrolling: 'Desplazamiento automático',
    oneClickTrade: 'Operación en 1 clic',
    performanceMode: 'Modo Rendimiento',
    shortOrderLabel: 'Etiqueta corta',
    hideTradeResults: 'Ocultar resultados',
    skipSignalConfirm: 'Omitir confirmación de señales',
    graphColorsSection: 'COLORES DEL GRÁFICO',
    upTrend: 'Tendencia Alcista',
    downTrend: 'Tendencia Bajista',
    backgroundSection: 'FONDO',
    chooseFile: 'Elegir archivo',
    backgroundOpacity: 'Opacidad del fondo',
    confirmTradeTitle: 'Confirmar operación',
    confirmBtn: 'Confirmar',
    cancelBtn: 'Cancelar',
  },
  pt: {
    webTradingPlatform: 'PLATAFORMA WEB DE TRADING',
    liveAccount: 'CONTA REAL',
    demoAccount: 'CONTA DEMO',
    deposit: 'Depósito',
    withdrawal: 'Retirada',
    trades: 'Negociações',
    orders: 'Ordens',
    navTrade: 'NEGOCIAR',
    navSupport: 'SUPORTE',
    navAccount: 'CONTA',
    navTournaments: 'TORNEIOS',
    navMarket: 'MERCADO',
    navMore: 'MAIS',
    navJoinUs: 'JUNTE-SE',
    navHelp: 'Ajuda',
    pendingTrade: 'ORDEM PENDENTE',
    timeLabel: 'Tempo',
    investment: 'Investimento',
    payout: 'Pagamento',
    buy: 'Compra',
    sell: 'Venda',
    settingsTitle: 'Configurações',
    languageLabel: 'Idioma',
    timezoneLabel: 'Fuso horário',
    templateSection: 'TEMA',
    lightMode: 'Modo Claro',
    twilightMode: 'Crepúsculo',
    fullNightMode: 'Noite Completa',
    platformSection: 'PLATAFORMA',
    gridsOpacity: 'Opacidade da grade',
    autoScrolling: 'Rolagem automática',
    oneClickTrade: 'Negociar em 1 clique',
    performanceMode: 'Modo Desempenho',
    shortOrderLabel: 'Rótulo curto',
    hideTradeResults: 'Ocultar resultados',
    skipSignalConfirm: 'Pular confirmação de sinais',
    graphColorsSection: 'CORES DO GRÁFICO',
    upTrend: 'Tendência de Alta',
    downTrend: 'Tendência de Baixa',
    backgroundSection: 'FUNDO',
    chooseFile: 'Escolher arquivo',
    backgroundOpacity: 'Opacidade do fundo',
    confirmTradeTitle: 'Confirmar operação',
    confirmBtn: 'Confirmar',
    cancelBtn: 'Cancelar',
  },
  id: {
    webTradingPlatform: 'PLATFORM TRADING WEB',
    liveAccount: 'AKUN LIVE',
    demoAccount: 'AKUN DEMO',
    deposit: 'Deposit',
    withdrawal: 'Penarikan',
    trades: 'Transaksi',
    orders: 'Order',
    navTrade: 'TRADING',
    navSupport: 'DUKUNGAN',
    navAccount: 'AKUN',
    navTournaments: 'TURNAMEN',
    navMarket: 'PASAR',
    navMore: 'LAINNYA',
    navJoinUs: 'GABUNG',
    navHelp: 'Bantuan',
    pendingTrade: 'PENDING TRADE',
    timeLabel: 'Waktu',
    investment: 'Investasi',
    payout: 'Pembayaran',
    buy: 'Naik',
    sell: 'Turun',
    settingsTitle: 'Pengaturan',
    languageLabel: 'Bahasa',
    timezoneLabel: 'Zona waktu',
    templateSection: 'TEMA',
    lightMode: 'Mode Terang',
    twilightMode: 'Senja',
    fullNightMode: 'Malam Penuh',
    platformSection: 'PLATFORM',
    gridsOpacity: 'Opasitas grid',
    autoScrolling: 'Gulir otomatis',
    oneClickTrade: 'Trading 1-klik',
    performanceMode: 'Mode Performa',
    shortOrderLabel: 'Label order singkat',
    hideTradeResults: 'Sembunyikan hasil',
    skipSignalConfirm: 'Lewati konfirmasi sinyal',
    graphColorsSection: 'WARNA GRAFIK',
    upTrend: 'Tren Naik',
    downTrend: 'Tren Turun',
    backgroundSection: 'LATAR BELAKANG',
    chooseFile: 'Pilih file',
    backgroundOpacity: 'Opasitas latar',
    confirmTradeTitle: 'Konfirmasi Trading',
    confirmBtn: 'Konfirmasi',
    cancelBtn: 'Batal',
  },
  ru: {
    webTradingPlatform: 'ВЕБ-ПЛАТФОРМА ДЛЯ ТРЕЙДИНГА',
    liveAccount: 'РЕАЛЬНЫЙ СЧЕТ',
    demoAccount: 'ДЕМО СЧЕТ',
    deposit: 'Пополнить',
    withdrawal: 'Вывод',
    trades: 'Сделки',
    orders: 'Ордера',
    navTrade: 'ТОРГОВЛЯ',
    navSupport: 'ПОДДЕРЖКА',
    navAccount: 'АККАУНТ',
    navTournaments: 'ТУРНИРЫ',
    navMarket: 'МАРКЕТ',
    navMore: 'ЕЩЕ',
    navJoinUs: 'СОЦСЕТИ',
    navHelp: 'Помощь',
    pendingTrade: 'ОТЛОЖЕННАЯ СДЕЛКА',
    timeLabel: 'Время',
    investment: 'Инвестиция',
    payout: 'Выплата',
    buy: 'Выше',
    sell: 'Ниже',
    settingsTitle: 'Настройки',
    languageLabel: 'Язык',
    timezoneLabel: 'Часовой пояс',
    templateSection: 'ТЕМА',
    lightMode: 'Светлая',
    twilightMode: 'Сумерки',
    fullNightMode: 'Ночная',
    platformSection: 'ПЛАТФОРМА',
    gridsOpacity: 'Прозрачность сетки',
    autoScrolling: 'Автопрокрутка',
    oneClickTrade: 'Сделка в 1 клик',
    performanceMode: 'Режим производительности',
    shortOrderLabel: 'Короткая метка',
    hideTradeResults: 'Скрыть результаты',
    skipSignalConfirm: 'Торговля по сигналам без окна',
    graphColorsSection: 'ЦВЕТА ГРАФИКА',
    upTrend: 'Восходящий тренд',
    downTrend: 'Нисходящий тренд',
    backgroundSection: 'ФОН',
    chooseFile: 'Выбрать файл',
    backgroundOpacity: 'Прозрачность фона',
    confirmTradeTitle: 'Подтвердить сделку',
    confirmBtn: 'Подтвердить',
    cancelBtn: 'Отмена',
  },
  ar: {
    webTradingPlatform: 'منصة التداول عبر الويب',
    liveAccount: 'حساب حقيقي',
    demoAccount: 'حساب تجريبي',
    deposit: 'إيداع',
    withdrawal: 'سحب',
    trades: 'الصفقات',
    orders: 'الأوامر',
    navTrade: 'تداول',
    navSupport: 'الدعم',
    navAccount: 'الحساب',
    navTournaments: 'البطولات',
    navMarket: 'السوق',
    navMore: 'المزيد',
    navJoinUs: 'انضم إلينا',
    navHelp: 'مساعدة',
    pendingTrade: 'صفقة معلقة',
    timeLabel: 'الوقت',
    investment: 'الاستثمار',
    payout: 'العائد',
    buy: 'شراء',
    sell: 'بيع',
    settingsTitle: 'الإعدادات',
    languageLabel: 'اللغة',
    timezoneLabel: 'المنطقة الزمنية',
    templateSection: 'المظهر',
    lightMode: 'الوضع الفاتح',
    twilightMode: 'الشفق',
    fullNightMode: 'الوضع الليلي',
    platformSection: 'المنصة',
    gridsOpacity: 'شفافية الشبكة',
    autoScrolling: 'التمرير التلقائي',
    oneClickTrade: 'تداول بنقرة واحدة',
    performanceMode: 'وضع الأداء',
    shortOrderLabel: 'تسمية قصيرة',
    hideTradeResults: 'إخفاء النتائج',
    skipSignalConfirm: 'تخطي تأكيد الإشارات',
    graphColorsSection: 'ألوان الرسم البياني',
    upTrend: 'اتجاه صاعد',
    downTrend: 'اتجاه هابط',
    backgroundSection: 'الخلفية',
    chooseFile: 'اختر ملف',
    backgroundOpacity: 'شفافية الخلفية',
    confirmTradeTitle: 'تأكيد الصفقة',
    confirmBtn: 'تأكيد',
    cancelBtn: 'إلغاء',
  },
  tr: {
    webTradingPlatform: 'WEB İŞLEM PLATFORMU',
    liveAccount: 'GERÇEK HESAP',
    demoAccount: 'DEMO HESAP',
    deposit: 'Yatır',
    withdrawal: 'Çekim',
    trades: 'İşlemler',
    orders: 'Emirler',
    navTrade: 'İŞLEM',
    navSupport: 'DESTEK',
    navAccount: 'HESAP',
    navTournaments: 'TURNUVALAR',
    navMarket: 'PAZAR',
    navMore: 'DAHA',
    navJoinUs: 'KATIL',
    navHelp: 'Yardım',
    pendingTrade: 'BEKLEYEN İŞLEM',
    timeLabel: 'Süre',
    investment: 'Yatırım',
    payout: 'Ödeme',
    buy: 'Yukarı',
    sell: 'Aşağı',
    settingsTitle: 'Ayarlar',
    languageLabel: 'Dil',
    timezoneLabel: 'Saat dilimi',
    templateSection: 'TEMA',
    lightMode: 'Açık Mod',
    twilightMode: 'Alacakaranlık',
    fullNightMode: 'Tam Gece',
    platformSection: 'PLATFORM',
    gridsOpacity: 'Izgara opaklığı',
    autoScrolling: 'Otomatik kaydırma',
    oneClickTrade: 'Tek tıkla işlem',
    performanceMode: 'Performans Modu',
    shortOrderLabel: 'Kısa emir etiketi',
    hideTradeResults: 'Sonuçları gizle',
    skipSignalConfirm: 'Sinyal onayını atla',
    graphColorsSection: 'GRAFİK RENKLERİ',
    upTrend: 'Yükseliş',
    downTrend: 'Düşüş',
    backgroundSection: 'ARKA PLAN',
    chooseFile: 'Dosya seç',
    backgroundOpacity: 'Arka plan opaklığı',
    confirmTradeTitle: 'İşlemi Onayla',
    confirmBtn: 'Onayla',
    cancelBtn: 'İptal',
  },
  vi: {
    webTradingPlatform: 'NỀN TẢNG GIAO DỊCH WEB',
    liveAccount: 'TÀI KHOẢN THỰC',
    demoAccount: 'TÀI KHOẢN DEMO',
    deposit: 'Nạp tiền',
    withdrawal: 'Rút tiền',
    trades: 'Giao dịch',
    orders: 'Lệnh chờ',
    navTrade: 'GIAO DỊCH',
    navSupport: 'HỖ TRỢ',
    navAccount: 'TÀI KHOẢN',
    navTournaments: 'GIẢI ĐẤU',
    navMarket: 'THỊ TRƯỜNG',
    navMore: 'THÊM',
    navJoinUs: 'THAM GIA',
    navHelp: 'Trợ giúp',
    pendingTrade: 'LỆNH CHỜ',
    timeLabel: 'Thời gian',
    investment: 'Đầu tư',
    payout: 'Lợi nhuận',
    buy: 'Tăng',
    sell: 'Giảm',
    settingsTitle: 'Cài đặt',
    languageLabel: 'Ngôn ngữ',
    timezoneLabel: 'Múi giờ',
    templateSection: 'GIAO DIỆN',
    lightMode: 'Chế độ Sáng',
    twilightMode: 'Chạng vạng',
    fullNightMode: 'Ban đêm',
    platformSection: 'NỀN TẢNG',
    gridsOpacity: 'Độ mờ lưới',
    autoScrolling: 'Tự động cuộn',
    oneClickTrade: 'Giao dịch 1 nhấp',
    performanceMode: 'Chế độ Hiệu suất',
    shortOrderLabel: 'Nhãn lệnh ngắn',
    hideTradeResults: 'Ẩn kết quả',
    skipSignalConfirm: 'Bỏ qua xác nhận tín hiệu',
    graphColorsSection: 'MÀU BIỂU ĐỒ',
    upTrend: 'Xu hướng Tăng',
    downTrend: 'Xu hướng Giảm',
    backgroundSection: 'HÌNH NỀN',
    chooseFile: 'Chọn tệp',
    backgroundOpacity: 'Độ mờ hình nền',
    confirmTradeTitle: 'Xác nhận giao dịch',
    confirmBtn: 'Xác nhận',
    cancelBtn: 'Hủy',
  },
};

interface SettingsContextValue {
  settings: PlatformSettings;
  updateSettings: (patch: Partial<PlatformSettings>) => void;
  t: (key: TranslationKey) => string;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_PLATFORM_SETTINGS,
  updateSettings: () => {},
  t: (k) => EN_DICT[k],
});

export const SettingsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const bgExplicitlyClearedRef = React.useRef(false);

  const [settings, setSettings] = useState<PlatformSettings>(() => {
    try {
      const didMigrateShortOrder = localStorage.getItem(SHORT_ORDER_MIGRATION_KEY) === '1';
      if (!didMigrateShortOrder) {
        localStorage.setItem(SHORT_ORDER_MIGRATION_KEY, '1');
      }
      const savedV2 = localStorage.getItem(STORAGE_KEY);
      if (savedV2) {
        const parsedV2 = JSON.parse(savedV2) as Partial<PlatformSettings>;
        return {
          ...DEFAULT_PLATFORM_SETTINGS,
          ...parsedV2,
          shortOrderLabel: didMigrateShortOrder ? (parsedV2.shortOrderLabel ?? true) : true,
        };
      }
      const savedV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (savedV1) {
        const parsedV1 = JSON.parse(savedV1) as Partial<PlatformSettings>;
        return {
          ...DEFAULT_PLATFORM_SETTINGS,
          ...parsedV1,
          timezoneOffsetMin: DEFAULT_PLATFORM_SETTINGS.timezoneOffsetMin,
          shortOrderLabel: didMigrateShortOrder ? (parsedV1.shortOrderLabel ?? true) : true,
        };
      }
    } catch {
      // Ignore storage read issues
    }
    return DEFAULT_PLATFORM_SETTINGS;
  });

  useEffect(() => {
    let active = true;
    loadBgImageFromIdb().then((idbImg) => {
      if (!active || !idbImg || bgExplicitlyClearedRef.current) return;
      setSettings((prev) => (prev.chartBackgroundImage ? prev : { ...prev, chartBackgroundImage: idbImg }));
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // If a large image exceeds localStorage quota, store settings metadata while IndexedDB keeps the full image
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...settings, chartBackgroundImage: null })
        );
      } catch {
        // Ignore
      }
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<PlatformSettings>) => {
    if ('chartBackgroundImage' in patch) {
      if (patch.chartBackgroundImage) {
        bgExplicitlyClearedRef.current = false;
        void saveBgImageToIdb(patch.chartBackgroundImage);
      } else {
        bgExplicitlyClearedRef.current = true;
        void saveBgImageToIdb(null);
      }
    }
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const t = useCallback(
    (key: TranslationKey) => {
      const dict = TRANSLATIONS[settings.language];
      return dict?.[key] ?? EN_DICT[key];
    },
    [settings.language]
  );

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, t }}>
      {children}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => useContext(SettingsContext);
