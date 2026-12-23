import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  FirestoreSettings,
  getDoc,
  getDocs,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
let firestoreInstance: Firestore;
try {
  const firestoreSettings = {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: 15,
    },
    useFetchStreams: false,
    ignoreUndefinedProperties: true,
  } as FirestoreSettings;
  firestoreInstance = initializeFirestore(
    app,
    firestoreSettings,
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({
  prompt: 'select_account',
});

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionCheckStarted = false;

async function isFirestoreRestReachable(): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      firebaseConfig.projectId
    )}/databases/${encodeURIComponent(
      firebaseConfig.firestoreDatabaseId
    )}/documents/test/connection?key=${encodeURIComponent(firebaseConfig.apiKey)}`;
    const res = await fetch(url, { method: 'GET', signal: controller.signal });
    // 200 (found) or 403 (rules denied) confirms the database & config are live (404 could mean missing database)
    return res.status === 200 || res.status === 403;
  } catch {
    return false;
  } finally {
    window.clearTimeout(timer);
  }
}

async function testConnection() {
  if (connectionCheckStarted) return;
  connectionCheckStarted = true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('the client is offline')) return;

    // Wait briefly and verify whether the Firestore REST backend is reachable before blaming config
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const restOk = await isFirestoreRestReachable();
    if (restOk) return;

    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch (retryError) {
      const retryMsg = retryError instanceof Error ? retryError.message : String(retryError);
      if (
        retryMsg.includes('the client is offline') &&
        (typeof navigator === 'undefined' || navigator.onLine !== false)
      ) {
        console.error('Please check your Firebase configuration.');
      }
    }
  }
}

if (typeof window !== 'undefined') {
  window.setTimeout(() => {
    void testConnection();
  }, 1200);
}

export interface PublicLeaderboardOverride {
  id: string;
  ownerUid: string;
  accountUid: string;
  displayName: string;
  country: string;
  profitBalance: number;
  lossBalance: number;
  netProfit: number;
  position: number;
  avatarUrl?: string;
  isPublic: boolean;
  updatedAtMs?: number;
}

const LEADERBOARD_COLLECTION = 'leaderboardEntries';

export function subscribeAuthUser(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function signOutFirebaseAuth(): Promise<void> {
  try {
    await signOut(auth);
  } catch (err) {
    console.error('Firebase sign-out warning:', err);
  }
}

export function subscribePublicLeaderboardOverrides(
  onData: (entries: PublicLeaderboardOverride[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, LEADERBOARD_COLLECTION),
    where('isPublic', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: PublicLeaderboardOverride[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs =
          updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
            ? updatedAtRaw.toMillis()
            : snapshot.metadata.hasPendingWrites
            ? Date.now()
            : 0;
        list.push({
          id: docSnap.id,
          ownerUid: String(d.ownerUid ?? docSnap.id),
          accountUid: String(d.accountUid ?? ''),
          displayName: String(d.displayName ?? `#${d.accountUid ?? 'Trader'}`),
          country: String(d.country ?? 'Bangladesh'),
          profitBalance: Number(d.profitBalance ?? 0),
          lossBalance: Number(d.lossBalance ?? 0),
          netProfit: Number(d.netProfit ?? 0),
          position: Math.max(0, Math.min(20, Math.round(Number(d.position ?? 0)))),
          avatarUrl: typeof d.avatarUrl === 'string' && d.avatarUrl ? d.avatarUrl : undefined,
          isPublic: Boolean(d.isPublic),
          updatedAtMs,
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, LEADERBOARD_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function savePublicLeaderboardOverride(input: {
  accountUid: string;
  displayName: string;
  country: string;
  profitBalance: number;
  lossBalance: number;
  position: number;
  avatarUrl?: string | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }

  const sanitizedUid = input.accountUid.replace(/[^a-zA-Z0-9_-]/g, '') || '91973015';
  const cleanName = (input.displayName.trim() || `#${sanitizedUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim() || 'Bangladesh').slice(0, 40);
  const profitBalance = Math.max(0, Math.min(100_000_000, Number(input.profitBalance.toFixed(2))));
  const lossBalance = Math.max(0, Math.min(100_000_000, Number(input.lossBalance.toFixed(2))));
  const netProfit = Number((profitBalance - lossBalance).toFixed(2));
  const position = Math.max(0, Math.min(20, Math.round(input.position)));

  const payload: Record<string, unknown> = {
    ownerUid: user.uid,
    accountUid: sanitizedUid.slice(0, 32),
    displayName: cleanName,
    country: cleanCountry,
    profitBalance,
    lossBalance,
    netProfit,
    position,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  if (input.avatarUrl && input.avatarUrl.length <= 150000) {
    payload.avatarUrl = input.avatarUrl;
  }

  const path = `${LEADERBOARD_COLLECTION}/${user.uid}`;
  try {
    await setDoc(doc(db, LEADERBOARD_COLLECTION, user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePublicLeaderboardOverride(): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;
  const path = `${LEADERBOARD_COLLECTION}/${user.uid}`;
  try {
    await deleteDoc(doc(db, LEADERBOARD_COLLECTION, user.uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminSaveUserLeaderboardOverride(input: {
  entryId: string;
  ownerUid: string;
  accountUid: string;
  displayName: string;
  country: string;
  profitBalance: number;
  lossBalance: number;
  position: number;
  avatarUrl?: string | null;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }

  const cleanEntryId = sanitizeDocId(input.entryId, '');
  if (!cleanEntryId) {
    throw new Error('INVALID_ENTRY_ID');
  }
  const cleanOwnerUid = sanitizeDocId(input.ownerUid || cleanEntryId, cleanEntryId);
  const sanitizedUid = input.accountUid.replace(/[^a-zA-Z0-9_-]/g, '') || cleanEntryId.slice(0, 32);
  const cleanName = (input.displayName.trim() || `#${sanitizedUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim() || 'Bangladesh').slice(0, 40);
  const profitBalance = Math.max(0, Math.min(100_000_000, Number(input.profitBalance.toFixed(2))));
  const lossBalance = Math.max(0, Math.min(100_000_000, Number(input.lossBalance.toFixed(2))));
  const netProfit = Number((profitBalance - lossBalance).toFixed(2));
  const position = Math.max(0, Math.min(20, Math.round(input.position)));

  const payload: Record<string, unknown> = {
    ownerUid: cleanOwnerUid,
    accountUid: sanitizedUid.slice(0, 32),
    displayName: cleanName,
    country: cleanCountry,
    profitBalance,
    lossBalance,
    netProfit,
    position,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };

  if (input.avatarUrl && input.avatarUrl.length <= 150000) {
    payload.avatarUrl = input.avatarUrl;
  }

  const path = `${LEADERBOARD_COLLECTION}/${cleanEntryId}`;
  try {
    await setDoc(doc(db, LEADERBOARD_COLLECTION, cleanEntryId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export const GLOBAL_REFRESH_ACCOUNT_MARKER = '__GLOBAL_REFRESH__';

export async function publishGlobalLeaderboardRefreshSignal(nonce: number): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('AUTH_REQUIRED');
  }
  const safeNonce = Math.max(1, Math.min(100_000_000, Math.round(nonce)));
  const payload = {
    ownerUid: user.uid,
    accountUid: GLOBAL_REFRESH_ACCOUNT_MARKER,
    displayName: `GLOBAL_REFRESH_${safeNonce}`,
    country: 'Global',
    profitBalance: 0,
    lossBalance: 0,
    netProfit: 0,
    position: 0,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };
  const path = `${LEADERBOARD_COLLECTION}/${user.uid}`;
  try {
    await setDoc(doc(db, LEADERBOARD_COLLECTION, user.uid), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ============================================================================
   CROSS-DEVICE LIVE WALLET & ADMIN BALANCE CONTROL (FIRESTORE SYNC)
   ============================================================================ */

export const CLOUD_SUPER_ADMIN_EMAILS = [
  'cr24.7.support@gmail.com',
  'nonmtg32@gmail.com',
  'verified2007tr@gmail.com',
] as const;
export const CLOUD_ADMIN_EMAIL = CLOUD_SUPER_ADMIN_EMAILS[0];
const WALLET_ACCOUNTS_COLLECTION = 'walletAccounts';
const USER_PROFILES_COLLECTION = 'userProfiles';
const VIP_ADMINS_COLLECTION = 'vipAdmins';

export interface CloudWalletAccount {
  ownerUid: string;
  accountUid: string;
  nickname: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  lastAdminBalanceSetAtMs: number;
  vipIndicatorsGranted?: boolean;
  lastAdminVipUpdatedAtMs?: number;
  adminReminderJson?: string;
  lastAdminMessageAtMs?: number;
  adminLockJson?: string;
  lastAdminLockUpdatedAtMs?: number;
  adminIsClosed?: boolean;
  adminClosedReason?: string;
  lastAdminCloseUpdatedAtMs?: number;
  updatedAtMs?: number;
}

export interface CloudUserProfile {
  ownerUid: string;
  accountUid: string;
  email: string;
  nickname: string;
  country: string;
  currency: string;
  updatedAtMs?: number;
}

function sanitizeDocId(raw: string, fallback: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '');
  return (clean || fallback).slice(0, 32);
}

function sanitizeCurrency(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z]/g, '');
  return (clean.length >= 2 ? clean : 'USD').slice(0, 8);
}

export interface VipAdminRecord {
  email: string;
  label: string;
  addedByEmail: string;
  addedAtMs?: number;
}

function normalizeEmailId(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidAdminEmailFormat(raw: string): boolean {
  const clean = normalizeEmailId(raw);
  return clean.length >= 5 && clean.length <= 160 && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,12}$/.test(clean);
}

export function isSuperAdminEmail(rawEmail: string): boolean {
  const cleanEmail = normalizeEmailId(rawEmail);
  return (CLOUD_SUPER_ADMIN_EMAILS as readonly string[]).includes(cleanEmail);
}

export function isVerifiedSuperAdmin(user: User | null = auth.currentUser): boolean {
  if (!user || !user.emailVerified) return false;
  return isSuperAdminEmail(user.email ?? '');
}

export function isVerifiedCloudAdmin(user: User | null = auth.currentUser): boolean {
  return isVerifiedSuperAdmin(user);
}

export async function checkIsCloudAdmin(user: User | null = auth.currentUser): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  const emailLower = (user.email ?? '').trim().toLowerCase();
  if (isSuperAdminEmail(emailLower)) return true;
  if (isValidAdminEmailFormat(emailLower)) {
    try {
      const vipSnap = await getDoc(doc(db, VIP_ADMINS_COLLECTION, emailLower));
      if (vipSnap.exists()) return true;
    } catch {
      // Ignore permission or network error and check fallback collection
    }
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export function subscribeMyVipAdminStatus(
  email: string,
  onChange: (isApprovedAdmin: boolean) => void
): () => void {
  const cleanEmail = normalizeEmailId(email);
  if (!isValidAdminEmailFormat(cleanEmail)) {
    onChange(false);
    return () => {};
  }
  if (isSuperAdminEmail(cleanEmail)) {
    onChange(true);
    return () => {};
  }
  return onSnapshot(
    doc(db, VIP_ADMINS_COLLECTION, cleanEmail),
    (snap) => {
      onChange(snap.exists());
    },
    (error) => {
      console.error('VIP admin status check warning:', error);
      onChange(false);
    }
  );
}

export function subscribeVipAdminsList(
  onData: (admins: VipAdminRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, VIP_ADMINS_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: VipAdminRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const addedAtRaw = d.addedAt as { toMillis?: () => number } | undefined;
        const addedAtMs =
          addedAtRaw && typeof addedAtRaw.toMillis === 'function' ? addedAtRaw.toMillis() : 0;
        list.push({
          email: String(d.email ?? docSnap.id).toLowerCase(),
          label: String(d.label ?? ''),
          addedByEmail: String(d.addedByEmail ?? CLOUD_ADMIN_EMAIL).toLowerCase(),
          addedAtMs,
        });
      });
      list.sort((a, b) => (b.addedAtMs ?? 0) - (a.addedAtMs ?? 0));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, VIP_ADMINS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function addVipAdminEmail(rawEmail: string, rawLabel = ''): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanEmail = normalizeEmailId(rawEmail);
  if (!isValidAdminEmailFormat(cleanEmail)) {
    throw new Error('INVALID_EMAIL');
  }
  const cleanLabel = rawLabel.trim().slice(0, 60);
  const addedByEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL);

  const path = `${VIP_ADMINS_COLLECTION}/${cleanEmail}`;
  try {
    await setDoc(doc(db, VIP_ADMINS_COLLECTION, cleanEmail), {
      email: cleanEmail,
      label: cleanLabel,
      addedByEmail,
      addedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeVipAdminEmail(rawEmail: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanEmail = normalizeEmailId(rawEmail);
  if (!isValidAdminEmailFormat(cleanEmail)) return;
  const path = `${VIP_ADMINS_COLLECTION}/${cleanEmail}`;
  try {
    await deleteDoc(doc(db, VIP_ADMINS_COLLECTION, cleanEmail));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeMyCloudWallet(
  ownerUid: string,
  onData: (wallet: CloudWalletAccount | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, WALLET_ACCOUNTS_COLLECTION),
    where('ownerUid', '==', ownerUid),
    limit(5)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      let best: CloudWalletAccount | null = null;
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs =
          updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
            ? updatedAtRaw.toMillis()
            : snapshot.metadata.hasPendingWrites
            ? Date.now()
            : 0;
        const item: CloudWalletAccount = {
          ownerUid: String(d.ownerUid ?? ownerUid),
          accountUid: String(d.accountUid ?? docSnap.id),
          nickname: String(d.nickname ?? `#${docSnap.id}`),
          country: String(d.country ?? 'Bangladesh'),
          currency: String(d.currency ?? 'USD'),
          liveBalance: Math.max(0, Number(d.liveBalance ?? 0)),
          demoBalance: Math.max(0, Number(d.demoBalance ?? 10000)),
          isOnline: Boolean(d.isOnline),
          lastAdminBalanceSetAtMs: Math.max(0, Number(d.lastAdminBalanceSetAtMs ?? 0)),
          vipIndicatorsGranted: Boolean(d.vipIndicatorsGranted),
          lastAdminVipUpdatedAtMs: Math.max(0, Number(d.lastAdminVipUpdatedAtMs ?? 0)),
          adminReminderJson: typeof d.adminReminderJson === 'string' ? d.adminReminderJson : '',
          lastAdminMessageAtMs: Math.max(0, Number(d.lastAdminMessageAtMs ?? 0)),
          adminLockJson: typeof d.adminLockJson === 'string' ? d.adminLockJson : '',
          lastAdminLockUpdatedAtMs: Math.max(0, Number(d.lastAdminLockUpdatedAtMs ?? 0)),
          adminIsClosed: Boolean(d.adminIsClosed),
          adminClosedReason: typeof d.adminClosedReason === 'string' ? d.adminClosedReason : '',
          lastAdminCloseUpdatedAtMs: Math.max(0, Number(d.lastAdminCloseUpdatedAtMs ?? 0)),
          updatedAtMs,
        };
        if (!best || (item.updatedAtMs ?? 0) >= (best.updatedAtMs ?? 0)) {
          best = item;
        }
      });
      onData(best);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, WALLET_ACCOUNTS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export function subscribeAdminCloudWallets(
  onData: (wallets: CloudWalletAccount[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, WALLET_ACCOUNTS_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudWalletAccount[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs =
          updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
            ? updatedAtRaw.toMillis()
            : snapshot.metadata.hasPendingWrites
            ? Date.now()
            : 0;
        list.push({
          ownerUid: String(d.ownerUid ?? ''),
          accountUid: String(d.accountUid ?? docSnap.id),
          nickname: String(d.nickname ?? `#${docSnap.id}`),
          country: String(d.country ?? 'Bangladesh'),
          currency: String(d.currency ?? 'USD'),
          liveBalance: Math.max(0, Number(d.liveBalance ?? 0)),
          demoBalance: Math.max(0, Number(d.demoBalance ?? 10000)),
          isOnline: Boolean(d.isOnline),
          lastAdminBalanceSetAtMs: Math.max(0, Number(d.lastAdminBalanceSetAtMs ?? 0)),
          vipIndicatorsGranted: Boolean(d.vipIndicatorsGranted),
          lastAdminVipUpdatedAtMs: Math.max(0, Number(d.lastAdminVipUpdatedAtMs ?? 0)),
          adminReminderJson: typeof d.adminReminderJson === 'string' ? d.adminReminderJson : '',
          lastAdminMessageAtMs: Math.max(0, Number(d.lastAdminMessageAtMs ?? 0)),
          adminLockJson: typeof d.adminLockJson === 'string' ? d.adminLockJson : '',
          lastAdminLockUpdatedAtMs: Math.max(0, Number(d.lastAdminLockUpdatedAtMs ?? 0)),
          adminIsClosed: Boolean(d.adminIsClosed),
          adminClosedReason: typeof d.adminClosedReason === 'string' ? d.adminClosedReason : '',
          lastAdminCloseUpdatedAtMs: Math.max(0, Number(d.lastAdminCloseUpdatedAtMs ?? 0)),
          updatedAtMs,
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, WALLET_ACCOUNTS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export function subscribeAdminCloudProfiles(
  onData: (profiles: CloudUserProfile[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, USER_PROFILES_COLLECTION), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudUserProfile[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
        const updatedAtMs =
          updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
            ? updatedAtRaw.toMillis()
            : snapshot.metadata.hasPendingWrites
            ? Date.now()
            : 0;
        list.push({
          ownerUid: String(d.ownerUid ?? docSnap.id),
          accountUid: String(d.accountUid ?? ''),
          email: String(d.email ?? ''),
          nickname: String(d.nickname ?? ''),
          country: String(d.country ?? 'Bangladesh'),
          currency: String(d.currency ?? 'USD'),
          updatedAtMs,
        });
      });
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, USER_PROFILES_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function syncMyCloudWalletAndProfile(input: {
  accountUid: string;
  email: string;
  nickname: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  syncBalance?: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanNickname = (input.nickname.trim() || `#${cleanAccountUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const cleanEmail = (input.email.trim() || user.email || 'user@quotex.local').slice(0, 160);
  const safeLive = Math.max(0, Math.min(100_000_000, Number(input.liveBalance.toFixed(2))));
  const safeDemo = Math.max(0, Math.min(100_000_000, Number(input.demoBalance.toFixed(2))));

  const profileRef = doc(db, USER_PROFILES_COLLECTION, user.uid);
  const profilePath = `${USER_PROFILES_COLLECTION}/${user.uid}`;
  try {
    await setDoc(profileRef, {
      ownerUid: user.uid,
      accountUid: cleanAccountUid,
      email: cleanEmail,
      nickname: cleanNickname,
      country: cleanCountry,
      currency: cleanCurrency,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  const walletRef = doc(db, WALLET_ACCOUNTS_COLLECTION, cleanAccountUid);
  const walletPath = `${WALLET_ACCOUNTS_COLLECTION}/${cleanAccountUid}`;
  try {
    const existingSnap = await getDoc(walletRef);
    if (!existingSnap.exists()) {
      await setDoc(walletRef, {
        ownerUid: user.uid,
        accountUid: cleanAccountUid,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        liveBalance: isVerifiedCloudAdmin(user) ? safeLive : 0,
        demoBalance: safeDemo,
        isOnline: Boolean(input.isOnline),
        lastAdminBalanceSetAtMs: 0,
        vipIndicatorsGranted: false,
        lastAdminVipUpdatedAtMs: 0,
        adminReminderJson: '',
        lastAdminMessageAtMs: 0,
        adminLockJson: '',
        lastAdminLockUpdatedAtMs: 0,
        adminIsClosed: false,
        adminClosedReason: '',
        lastAdminCloseUpdatedAtMs: 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      if (existingData.ownerUid !== user.uid && !isVerifiedCloudAdmin(user)) {
        return;
      }
      const existingLive = Math.max(0, Number(existingData.liveBalance ?? 0));
      const allowOwnerIncrease =
        existingLive > 0 && safeLive <= existingLive * 2;
      const clampedLive = isVerifiedCloudAdmin(user)
        ? safeLive
        : safeLive <= existingLive || allowOwnerIncrease
        ? safeLive
        : existingLive;

      await updateDoc(walletRef, {
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        demoBalance: safeDemo,
        isOnline: Boolean(input.isOnline),
        ...(input.syncBalance ? { liveBalance: clampedLive } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, walletPath);
  }
}

export async function adminSetCloudUserLiveBalance(input: {
  accountUid: string;
  ownerUid?: string;
  nickname: string;
  country: string;
  currency: string;
  newLiveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  setAtMs: number;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('AUTH_REQUIRED');
  if (!user.emailVerified) throw new Error('EMAIL_UNVERIFIED');

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanNickname = (input.nickname.trim() || `#${cleanAccountUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const safeLive = Math.max(0, Math.min(100_000_000, Number(input.newLiveBalance.toFixed(2))));
  const safeDemo = Math.max(0, Math.min(100_000_000, Number(input.demoBalance.toFixed(2))));

  const walletRef = doc(db, WALLET_ACCOUNTS_COLLECTION, cleanAccountUid);
  const walletPath = `${WALLET_ACCOUNTS_COLLECTION}/${cleanAccountUid}`;
  try {
    const existingSnap = await getDoc(walletRef);
    if (existingSnap.exists()) {
      await updateDoc(walletRef, {
        liveBalance: safeLive,
        lastAdminBalanceSetAtMs: input.setAtMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      const ownerId = sanitizeDocId(input.ownerUid || user.uid, user.uid);
      await setDoc(walletRef, {
        ownerUid: ownerId,
        accountUid: cleanAccountUid,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        liveBalance: safeLive,
        demoBalance: safeDemo,
        isOnline: Boolean(input.isOnline),
        lastAdminBalanceSetAtMs: input.setAtMs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, walletPath);
  }
}

export async function adminSetCloudUserVipIndicators(input: {
  accountUid: string;
  ownerUid?: string;
  nickname: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  enabled: boolean;
  updatedAtMs: number;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('AUTH_REQUIRED');
  if (!user.emailVerified) throw new Error('EMAIL_UNVERIFIED');

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanNickname = (input.nickname.trim() || `#${cleanAccountUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const safeLive = Math.max(0, Math.min(100_000_000, Number(input.liveBalance.toFixed(2))));
  const safeDemo = Math.max(0, Math.min(100_000_000, Number(input.demoBalance.toFixed(2))));

  const walletRef = doc(db, WALLET_ACCOUNTS_COLLECTION, cleanAccountUid);
  const walletPath = `${WALLET_ACCOUNTS_COLLECTION}/${cleanAccountUid}`;
  try {
    const existingSnap = await getDoc(walletRef);
    if (existingSnap.exists()) {
      await updateDoc(walletRef, {
        vipIndicatorsGranted: Boolean(input.enabled),
        lastAdminVipUpdatedAtMs: input.updatedAtMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      const ownerId = sanitizeDocId(input.ownerUid || user.uid, user.uid);
      await setDoc(walletRef, {
        ownerUid: ownerId,
        accountUid: cleanAccountUid,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        liveBalance: safeLive,
        demoBalance: safeDemo,
        isOnline: Boolean(input.isOnline),
        lastAdminBalanceSetAtMs: 0,
        vipIndicatorsGranted: Boolean(input.enabled),
        lastAdminVipUpdatedAtMs: input.updatedAtMs,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, walletPath);
  }
}

export async function getMyCloudWallet(ownerUid: string): Promise<CloudWalletAccount | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return null;
  try {
    const q = query(
      collection(db, WALLET_ACCOUNTS_COLLECTION),
      where('ownerUid', '==', ownerUid),
      limit(5)
    );
    const snapshot = await getDocs(q);
    let best: CloudWalletAccount | null = null;
    snapshot.forEach((docSnap) => {
      const d = docSnap.data();
      const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
      const updatedAtMs =
        updatedAtRaw && typeof updatedAtRaw.toMillis === 'function' ? updatedAtRaw.toMillis() : 0;
      const item: CloudWalletAccount = {
        ownerUid: String(d.ownerUid ?? ownerUid),
        accountUid: String(d.accountUid ?? docSnap.id),
        nickname: String(d.nickname ?? `#${docSnap.id}`),
        country: String(d.country ?? 'Bangladesh'),
        currency: String(d.currency ?? 'USD'),
        liveBalance: Math.max(0, Number(d.liveBalance ?? 0)),
        demoBalance: Math.max(0, Number(d.demoBalance ?? 10000)),
        isOnline: Boolean(d.isOnline),
        lastAdminBalanceSetAtMs: Math.max(0, Number(d.lastAdminBalanceSetAtMs ?? 0)),
        vipIndicatorsGranted: Boolean(d.vipIndicatorsGranted),
        lastAdminVipUpdatedAtMs: Math.max(0, Number(d.lastAdminVipUpdatedAtMs ?? 0)),
        adminReminderJson: typeof d.adminReminderJson === 'string' ? d.adminReminderJson : '',
        lastAdminMessageAtMs: Math.max(0, Number(d.lastAdminMessageAtMs ?? 0)),
        adminLockJson: typeof d.adminLockJson === 'string' ? d.adminLockJson : '',
        lastAdminLockUpdatedAtMs: Math.max(0, Number(d.lastAdminLockUpdatedAtMs ?? 0)),
        adminIsClosed: Boolean(d.adminIsClosed),
        adminClosedReason: typeof d.adminClosedReason === 'string' ? d.adminClosedReason : '',
        lastAdminCloseUpdatedAtMs: Math.max(0, Number(d.lastAdminCloseUpdatedAtMs ?? 0)),
        updatedAtMs,
      };
      if (!best || (item.updatedAtMs ?? 0) >= (best.updatedAtMs ?? 0)) {
        best = item;
      }
    });
    return best;
  } catch (error) {
    console.error('getMyCloudWallet warning:', error);
    return null;
  }
}

async function adminPatchWalletFields(
  input: {
    accountUid: string;
    ownerUid?: string;
    nickname: string;
    country: string;
    currency: string;
    liveBalance: number;
    demoBalance: number;
    isOnline: boolean;
  },
  patch: Record<string, unknown>
): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('AUTH_REQUIRED');
  if (!user.emailVerified) throw new Error('EMAIL_UNVERIFIED');

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanNickname = (input.nickname.trim() || `#${cleanAccountUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const safeLive = Math.max(0, Math.min(100_000_000, Number(input.liveBalance.toFixed(2))));
  const safeDemo = Math.max(0, Math.min(100_000_000, Number(input.demoBalance.toFixed(2))));

  const walletRef = doc(db, WALLET_ACCOUNTS_COLLECTION, cleanAccountUid);
  const walletPath = `${WALLET_ACCOUNTS_COLLECTION}/${cleanAccountUid}`;
  try {
    const existingSnap = await getDoc(walletRef);
    if (existingSnap.exists()) {
      await updateDoc(walletRef, {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } else {
      const ownerId = sanitizeDocId(input.ownerUid || user.uid, user.uid);
      await setDoc(walletRef, {
        ownerUid: ownerId,
        accountUid: cleanAccountUid,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        liveBalance: safeLive,
        demoBalance: safeDemo,
        isOnline: Boolean(input.isOnline),
        lastAdminBalanceSetAtMs: 0,
        vipIndicatorsGranted: false,
        lastAdminVipUpdatedAtMs: 0,
        adminReminderJson: '',
        lastAdminMessageAtMs: 0,
        adminLockJson: '',
        lastAdminLockUpdatedAtMs: 0,
        adminIsClosed: false,
        adminClosedReason: '',
        lastAdminCloseUpdatedAtMs: 0,
        ...patch,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, walletPath);
  }
}

export async function adminSetCloudUserReminder(input: {
  accountUid: string;
  ownerUid?: string;
  nickname: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  reminderJson: string;
  updatedAtMs: number;
}): Promise<void> {
  const safeJson = input.reminderJson.slice(0, 4000);
  await adminPatchWalletFields(input, {
    adminReminderJson: safeJson,
    lastAdminMessageAtMs: input.updatedAtMs,
  });
}

export async function adminSetCloudUserLock(input: {
  accountUid: string;
  ownerUid?: string;
  nickname: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  lockJson: string;
  updatedAtMs: number;
}): Promise<void> {
  const safeJson = input.lockJson.slice(0, 1500);
  await adminPatchWalletFields(input, {
    adminLockJson: safeJson,
    lastAdminLockUpdatedAtMs: input.updatedAtMs,
  });
}

export async function adminSetCloudUserClosed(input: {
  accountUid: string;
  ownerUid?: string;
  nickname: string;
  country: string;
  currency: string;
  liveBalance: number;
  demoBalance: number;
  isOnline: boolean;
  isClosed: boolean;
  closedReason: string;
  updatedAtMs: number;
}): Promise<void> {
  const safeReason = input.closedReason.trim().slice(0, 500);
  await adminPatchWalletFields(input, {
    adminIsClosed: Boolean(input.isClosed),
    adminClosedReason: safeReason,
    lastAdminCloseUpdatedAtMs: input.updatedAtMs,
  });
}

/* ============================================================================
   CROSS-DEVICE PRIVATE TRADE HISTORY, ANALYTICS & DEMO/LIVE STATE SYNC
   ============================================================================ */

const USER_TRADE_STATES_COLLECTION = 'userTradeStates';
const MAX_TRADES_JSON_LENGTH = 119000;
const MAX_CLOUD_TRADES = 250;

export interface CloudTradeRecord {
  id: string;
  pairId: string;
  symbol: string;
  accountMode?: 'live' | 'demo';
  direction: 'buy' | 'sell';
  amount: number;
  payoutRate: number;
  entryPrice: number;
  openTime: number;
  expiryTime: number;
  status: 'open' | 'pending' | 'won' | 'lost';
  triggerPrice?: number;
  closePrice?: number;
  profit?: number;
  expiryMode?: 'time' | 'timer';
}

export interface CloudUserTradeState {
  ownerUid: string;
  accountUid: string;
  trades: CloudTradeRecord[];
  tradeCount: number;
  liveBalance: number;
  demoBalance: number;
  currency: string;
  accountMode: 'live' | 'demo';
  updatedAtMs: number;
}

function compactTradesForCloud(trades: CloudTradeRecord[]): CloudTradeRecord[] {
  return trades
    .slice(0, MAX_CLOUD_TRADES)
    .filter(
      (t) =>
        t &&
        typeof t.id === 'string' &&
        typeof t.pairId === 'string' &&
        typeof t.symbol === 'string' &&
        (t.direction === 'buy' || t.direction === 'sell') &&
        (t.status === 'open' || t.status === 'pending' || t.status === 'won' || t.status === 'lost') &&
        Number.isFinite(t.amount) &&
        Number.isFinite(t.openTime) &&
        Number.isFinite(t.expiryTime)
    )
    .map((t) => {
      const clean: CloudTradeRecord = {
        id: String(t.id).slice(0, 64),
        pairId: String(t.pairId).slice(0, 32),
        symbol: String(t.symbol).slice(0, 32),
        accountMode: t.accountMode === 'demo' ? 'demo' : 'live',
        direction: t.direction,
        amount: Number(Number(t.amount).toFixed(2)),
        payoutRate: Number(Number(t.payoutRate || 0).toFixed(2)),
        entryPrice: Number(t.entryPrice || 0),
        openTime: Math.round(t.openTime),
        expiryTime: Math.round(t.expiryTime),
        status: t.status,
      };
      if (typeof t.triggerPrice === 'number' && Number.isFinite(t.triggerPrice)) {
        clean.triggerPrice = t.triggerPrice;
      }
      if (typeof t.closePrice === 'number' && Number.isFinite(t.closePrice)) {
        clean.closePrice = t.closePrice;
      }
      if (typeof t.profit === 'number' && Number.isFinite(t.profit)) {
        clean.profit = Number(t.profit.toFixed(2));
      }
      if (t.expiryMode === 'time' || t.expiryMode === 'timer') {
        clean.expiryMode = t.expiryMode;
      }
      return clean;
    });
}

function serializeTradesBounded(trades: CloudTradeRecord[]): {
  json: string;
  count: number;
} {
  let list = compactTradesForCloud(trades);
  let json = JSON.stringify(list);
  while (json.length > MAX_TRADES_JSON_LENGTH && list.length > 0) {
    // Drop oldest entries so recent trades always stay synced
    list = list.slice(0, Math.max(0, Math.floor(list.length * 0.85)));
    json = JSON.stringify(list);
  }
  return { json, count: list.length };
}

function parseCloudTradesJson(raw: unknown): CloudTradeRecord[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return compactTradesForCloud(parsed as CloudTradeRecord[]);
  } catch {
    return [];
  }
}

export function subscribeMyCloudTradeState(
  ownerUid: string,
  onData: (state: CloudUserTradeState | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const path = `${USER_TRADE_STATES_COLLECTION}/${ownerUid}`;
  return onSnapshot(
    doc(db, USER_TRADE_STATES_COLLECTION, ownerUid),
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      const d = docSnap.data();
      const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
      const updatedAtMs =
        updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
          ? updatedAtRaw.toMillis()
          : docSnap.metadata.hasPendingWrites
          ? Date.now()
          : 0;
      const trades = parseCloudTradesJson(d.tradesJson);
      onData({
        ownerUid: String(d.ownerUid ?? ownerUid),
        accountUid: String(d.accountUid ?? ''),
        trades,
        tradeCount: trades.length,
        liveBalance: Math.max(0, Math.min(100_000_000, Number(d.liveBalance ?? 0))),
        demoBalance: Math.max(0, Math.min(100_000_000, Number(d.demoBalance ?? 10000))),
        currency: sanitizeCurrency(String(d.currency ?? 'USD')),
        accountMode: d.accountMode === 'demo' ? 'demo' : 'live',
        updatedAtMs,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function saveMyCloudTradeState(input: {
  accountUid: string;
  trades: CloudTradeRecord[];
  liveBalance: number;
  demoBalance: number;
  currency: string;
  accountMode: 'live' | 'demo';
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanCurrency = sanitizeCurrency(input.currency);
  const safeLive = Math.max(0, Math.min(100_000_000, Number(input.liveBalance.toFixed(2))));
  const safeDemo = Math.max(0, Math.min(100_000_000, Number(input.demoBalance.toFixed(2))));
  const safeMode: 'live' | 'demo' = input.accountMode === 'demo' ? 'demo' : 'live';
  const { json, count } = serializeTradesBounded(input.trades);

  const path = `${USER_TRADE_STATES_COLLECTION}/${user.uid}`;
  try {
    await setDoc(doc(db, USER_TRADE_STATES_COLLECTION, user.uid), {
      ownerUid: user.uid,
      accountUid: cleanAccountUid,
      tradesJson: json,
      tradeCount: Math.min(300, Math.max(0, count)),
      liveBalance: safeLive,
      demoBalance: safeDemo,
      currency: cleanCurrency,
      accountMode: safeMode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ============================================================================
   CROSS-DEVICE WITHDRAWAL REQUESTS & SUPER ADMIN MANUAL VERIFICATION SYNC
   ============================================================================ */

const WITHDRAWAL_REQUESTS_COLLECTION = 'withdrawalRequests';

export type WithdrawalRequestStatus = 'pending' | 'succeeded' | 'failed';

export interface CloudWithdrawalRequest {
  requestId: string;
  ownerUid: string;
  accountUid: string;
  userEmail: string;
  firstName: string;
  lastName: string;
  method: string;
  methodId: string;
  receiveType: string;
  accountDetails: string;
  amount: number;
  currency: string;
  status: WithdrawalRequestStatus;
  dateStr: string;
  timeStr: string;
  createdAtMs: number;
  reviewedByEmail?: string;
  reviewedAtMs?: number;
  adminNote?: string;
  refunded?: boolean;
  updatedAtMs?: number;
}

function mapWithdrawalDoc(
  docId: string,
  d: Record<string, unknown>,
  hasPendingWrites: boolean
): CloudWithdrawalRequest {
  const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
  const updatedAtMs =
    updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
      ? updatedAtRaw.toMillis()
      : hasPendingWrites
      ? Date.now()
      : 0;
  const rawStatus = String(d.status ?? 'pending');
  const status: WithdrawalRequestStatus =
    rawStatus === 'succeeded' || rawStatus === 'failed' ? rawStatus : 'pending';
  return {
    requestId: String(d.requestId ?? docId),
    ownerUid: String(d.ownerUid ?? ''),
    accountUid: String(d.accountUid ?? ''),
    userEmail: String(d.userEmail ?? ''),
    firstName: String(d.firstName ?? ''),
    lastName: String(d.lastName ?? ''),
    method: String(d.method ?? 'Binance Pay'),
    methodId: String(d.methodId ?? 'binance-pay'),
    receiveType: String(d.receiveType ?? ''),
    accountDetails: String(d.accountDetails ?? ''),
    amount: Math.max(0, Number(d.amount ?? 0)),
    currency: sanitizeCurrency(String(d.currency ?? 'USD')),
    status,
    dateStr: String(d.dateStr ?? ''),
    timeStr: String(d.timeStr ?? ''),
    createdAtMs: Math.max(0, Number(d.createdAtMs ?? updatedAtMs ?? 0)),
    reviewedByEmail: typeof d.reviewedByEmail === 'string' ? d.reviewedByEmail : '',
    reviewedAtMs: Math.max(0, Number(d.reviewedAtMs ?? 0)),
    adminNote: typeof d.adminNote === 'string' ? d.adminNote : '',
    refunded: Boolean(d.refunded),
    updatedAtMs,
  };
}

function isPermissionDeniedError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const e = error as { code?: unknown; message?: unknown };
  if (e.code === 'permission-denied') return true;
  if (typeof e.message === 'string' && e.message.includes('Missing or insufficient permissions')) {
    return true;
  }
  return false;
}

export async function createCloudWithdrawalRequest(input: {
  requestId: string;
  accountUid: string;
  userEmail: string;
  firstName: string;
  lastName: string;
  method: string;
  methodId: string;
  receiveType: string;
  accountDetails: string;
  amount: number;
  currency: string;
  dateStr: string;
  timeStr: string;
  createdAtMs: number;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const cleanRequestId = sanitizeDocId(input.requestId, `${Date.now()}`);
  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanEmail = (input.userEmail.trim() || user.email || 'user@quotex.local').slice(0, 160);
  const cleanFirst = (input.firstName.trim() || 'Trader').slice(0, 60);
  const cleanLast = (input.lastName.trim() || 'User').slice(0, 60);
  const cleanMethod = (input.method.trim() || 'Binance Pay').slice(0, 48);
  const cleanMethodId = sanitizeDocId(input.methodId, 'binance-pay');
  const cleanReceiveType = (input.receiveType.trim() || 'Account ID').slice(0, 48);
  const cleanDetails = input.accountDetails.trim().slice(0, 160);
  const safeAmount = Math.max(10, Math.min(100_000_000, Number(input.amount.toFixed(2))));
  const cleanCurrency = sanitizeCurrency(input.currency);
  const cleanDate = (input.dateStr.trim() || '01.01.2026').slice(0, 16);
  const cleanTime = (input.timeStr.trim() || '00:00:00').slice(0, 16);
  const safeCreatedAtMs = Math.max(0, Math.round(input.createdAtMs || Date.now()));

  const path = `${WITHDRAWAL_REQUESTS_COLLECTION}/${cleanRequestId}`;
  try {
    await setDoc(doc(db, WITHDRAWAL_REQUESTS_COLLECTION, cleanRequestId), {
      requestId: cleanRequestId,
      ownerUid: user.uid,
      accountUid: cleanAccountUid,
      userEmail: cleanEmail,
      firstName: cleanFirst,
      lastName: cleanLast,
      method: cleanMethod,
      methodId: cleanMethodId,
      receiveType: cleanReceiveType,
      accountDetails: cleanDetails,
      amount: safeAmount,
      currency: cleanCurrency,
      status: 'pending',
      dateStr: cleanDate,
      timeStr: cleanTime,
      createdAtMs: safeCreatedAtMs,
      reviewedByEmail: '',
      reviewedAtMs: 0,
      adminNote: '',
      refunded: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeMyCloudWithdrawalRequests(
  ownerUid: string,
  onData: (items: CloudWithdrawalRequest[]) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const q = query(
    collection(db, WITHDRAWAL_REQUESTS_COLLECTION),
    where('ownerUid', '==', ownerUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudWithdrawalRequest[] = [];
      snapshot.forEach((docSnap) => {
        list.push(
          mapWithdrawalDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            snapshot.metadata.hasPendingWrites
          )
        );
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        if (onRulesNotDeployed) onRulesNotDeployed();
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, WITHDRAWAL_REQUESTS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export function subscribeSuperAdminWithdrawalRequests(
  onData: (items: CloudWithdrawalRequest[]) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const q = query(collection(db, WITHDRAWAL_REQUESTS_COLLECTION), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudWithdrawalRequest[] = [];
      snapshot.forEach((docSnap) => {
        list.push(
          mapWithdrawalDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            snapshot.metadata.hasPendingWrites
          )
        );
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        if (onRulesNotDeployed) onRulesNotDeployed();
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, WITHDRAWAL_REQUESTS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function superAdminReviewWithdrawalRequest(input: {
  requestId: string;
  status: WithdrawalRequestStatus;
  adminNote?: string;
  refunded?: boolean;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanRequestId = sanitizeDocId(input.requestId, '');
  if (!cleanRequestId) throw new Error('INVALID_REQUEST_ID');

  const cleanNote = (input.adminNote ?? '').trim().slice(0, 300);
  const reviewerEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL).slice(0, 160);
  const path = `${WITHDRAWAL_REQUESTS_COLLECTION}/${cleanRequestId}`;

  try {
    await updateDoc(doc(db, WITHDRAWAL_REQUESTS_COLLECTION, cleanRequestId), {
      status: input.status,
      reviewedByEmail: reviewerEmail,
      reviewedAtMs: Date.now(),
      adminNote: cleanNote,
      refunded: Boolean(input.refunded),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SuperAdminEditWithdrawalInput {
  requestId: string;
  method: string;
  methodId: string;
  receiveType: string;
  accountDetails: string;
  amount: number;
  dateStr: string;
  timeStr: string;
  createdAtMs: number;
  status: WithdrawalRequestStatus;
  adminNote?: string;
}

export async function superAdminEditWithdrawalRequest(
  input: SuperAdminEditWithdrawalInput
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanRequestId = sanitizeDocId(input.requestId, '');
  if (!cleanRequestId) throw new Error('INVALID_REQUEST_ID');

  const cleanMethod = (input.method.trim() || 'Binance Pay').slice(0, 48);
  const cleanMethodId = sanitizeDocId(input.methodId, 'binance-pay');
  const cleanReceiveType = (input.receiveType.trim() || 'Account ID').slice(0, 48);
  const cleanDetails = input.accountDetails.trim().slice(0, 160);
  const safeAmount = Math.max(10, Math.min(100_000_000, Number(input.amount.toFixed(2))));
  const cleanDate = (input.dateStr.trim() || '01.01.2026').slice(0, 16);
  const cleanTime = (input.timeStr.trim() || '00:00:00').slice(0, 16);
  const safeCreatedAtMs = Math.max(0, Math.round(input.createdAtMs || Date.now()));
  const safeStatus: WithdrawalRequestStatus =
    input.status === 'succeeded' || input.status === 'failed' ? input.status : 'pending';
  const cleanNote = (input.adminNote ?? '').trim().slice(0, 300);
  const reviewerEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL).slice(0, 160);
  const path = `${WITHDRAWAL_REQUESTS_COLLECTION}/${cleanRequestId}`;

  try {
    await updateDoc(doc(db, WITHDRAWAL_REQUESTS_COLLECTION, cleanRequestId), {
      method: cleanMethod,
      methodId: cleanMethodId,
      receiveType: cleanReceiveType,
      accountDetails: cleanDetails,
      amount: safeAmount,
      dateStr: cleanDate,
      timeStr: cleanTime,
      createdAtMs: safeCreatedAtMs,
      status: safeStatus,
      adminNote: cleanNote,
      reviewedByEmail: reviewerEmail,
      reviewedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ============================================================================
   GLOBAL PLATFORM NOTIFICATIONS (ADMIN BROADCAST TO ALL USERS)
   ============================================================================ */

const GLOBAL_NOTIFICATIONS_COLLECTION = 'globalNotifications';

export type GlobalNotificationAction = 'none' | 'deposit' | 'trader2026' | 'tournaments';

export const GLOBAL_NOTIFICATION_BANNERS = [
  '',
  '/assets/icons/notif_weekend_bonus.png',
  '/assets/icons/notif_join_race.png',
] as const;

export interface GlobalNotificationRecord {
  id: string;
  title: string;
  body: string;
  promoCode: string;
  subNote: string;
  banner: string;
  action: GlobalNotificationAction;
  timestampStr: string;
  isPublic: boolean;
  createdByEmail: string;
  createdByUid: string;
  createdAtMs: number;
}

function formatGlobalNotifTimestamp(ms: number): string {
  const d = new Date(ms);
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export function subscribeGlobalNotifications(
  onData: (items: GlobalNotificationRecord[]) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const q = query(
    collection(db, GLOBAL_NOTIFICATIONS_COLLECTION),
    where('isPublic', '==', true),
    limit(50)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: GlobalNotificationRecord[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const rawAction = String(d.action ?? 'none');
        const action: GlobalNotificationAction =
          rawAction === 'deposit' ||
          rawAction === 'trader2026' ||
          rawAction === 'tournaments'
            ? rawAction
            : 'none';
        const rawBanner = String(d.banner ?? '');
        const banner = (GLOBAL_NOTIFICATION_BANNERS as readonly string[]).includes(rawBanner)
          ? rawBanner
          : '';
        list.push({
          id: String(d.id ?? docSnap.id),
          title: String(d.title ?? '').slice(0, 140),
          body: String(d.body ?? '').slice(0, 1000),
          promoCode: String(d.promoCode ?? '').slice(0, 32),
          subNote: String(d.subNote ?? '').slice(0, 240),
          banner,
          action,
          timestampStr: String(d.timestampStr ?? '').slice(0, 24),
          isPublic: Boolean(d.isPublic),
          createdByEmail: String(d.createdByEmail ?? '').slice(0, 160),
          createdByUid: String(d.createdByUid ?? '').slice(0, 128),
          createdAtMs: Math.max(0, Number(d.createdAtMs ?? 0)),
        });
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        if (onRulesNotDeployed) onRulesNotDeployed();
        return;
      }
      try {
        handleFirestoreError(error, OperationType.LIST, GLOBAL_NOTIFICATIONS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function publishGlobalNotification(input: {
  title: string;
  body: string;
  promoCode?: string;
  subNote?: string;
  banner?: string;
  action?: GlobalNotificationAction;
}): Promise<GlobalNotificationRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');

  const nowMs = Date.now();
  const rand = Math.random().toString(36).slice(2, 7).replace(/[^a-z0-9]/g, 'x');
  const notifId = `gn_${nowMs}_${rand}`.slice(0, 64);
  const title = input.title.trim().slice(0, 140);
  const body = input.body.trim().slice(0, 1000);
  if (!title || !body) {
    throw new Error('INVALID_CONTENT');
  }
  const promoCode = (input.promoCode ?? '').trim().slice(0, 32);
  const subNote = (input.subNote ?? '').trim().slice(0, 240);
  const rawBanner = (input.banner ?? '').trim();
  const banner = (GLOBAL_NOTIFICATION_BANNERS as readonly string[]).includes(rawBanner)
    ? rawBanner
    : '';
  const rawAction = input.action ?? 'none';
  const action: GlobalNotificationAction =
    rawAction === 'deposit' || rawAction === 'trader2026' || rawAction === 'tournaments'
      ? rawAction
      : 'none';
  const timestampStr = formatGlobalNotifTimestamp(nowMs).slice(0, 24);
  const createdByEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL).slice(0, 160);
  const createdByUid = user.uid.slice(0, 128);

  const path = `${GLOBAL_NOTIFICATIONS_COLLECTION}/${notifId}`;
  try {
    await setDoc(doc(db, GLOBAL_NOTIFICATIONS_COLLECTION, notifId), {
      id: notifId,
      title,
      body,
      promoCode,
      subNote,
      banner,
      action,
      timestampStr,
      isPublic: true,
      createdByEmail,
      createdByUid,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    return {
      id: notifId,
      title,
      body,
      promoCode,
      subNote,
      banner,
      action,
      timestampStr,
      isPublic: true,
      createdByEmail,
      createdByUid,
      createdAtMs: nowMs,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGlobalNotification(notifId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  const cleanId = notifId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!cleanId) return;
  const path = `${GLOBAL_NOTIFICATIONS_COLLECTION}/${cleanId}`;
  try {
    await deleteDoc(doc(db, GLOBAL_NOTIFICATIONS_COLLECTION, cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ============================================================================
   DEPOSIT REQUESTS (Auto-Verified Binance Pay Orders)
   ============================================================================ */

const DEPOSIT_REQUESTS_COLLECTION = 'depositRequests';

export interface CloudDepositRequest {
  orderId: string;
  ownerUid: string;
  method: string;
  amount: number;
  bonusAmount: number;
  totalCredit: number;
  promoCode: string;
  currency: string;
  status: 'pending' | 'succeeded' | 'failed';
  matchedTxId: string;
  createdAtMs: number;
  verifiedAtMs: number;
}

export async function getCurrentFirebaseIdToken(): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

export async function createDepositRequestInCloud(input: {
  orderId: string;
  method: string;
  amount: number;
  bonusAmount: number;
  totalCredit: number;
  promoCode?: string;
  currency: string;
  createdAtMs: number;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const cleanId = input.orderId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (!cleanId) return false;

  const amount = Math.max(1, Math.min(1000000, Number(input.amount.toFixed(2))));
  const bonusAmount = Math.max(0, Math.min(1000000, Number(input.bonusAmount.toFixed(2))));
  const totalCredit = Math.max(1, Math.min(2000000, Number(input.totalCredit.toFixed(2))));
  const cleanCurrency = (input.currency || 'USDT')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 8) || 'USDT';

  try {
    await setDoc(doc(db, DEPOSIT_REQUESTS_COLLECTION, cleanId), {
      orderId: cleanId,
      ownerUid: user.uid,
      method: (input.method || 'Binance Pay').trim().slice(0, 48),
      amount,
      bonusAmount,
      totalCredit,
      promoCode: (input.promoCode || '').trim().slice(0, 32),
      currency: cleanCurrency,
      status: 'pending',
      matchedTxId: '',
      createdAtMs: Math.max(0, Math.round(input.createdAtMs)),
      verifiedAtMs: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    // Non-fatal while rules are pending manual console publish
    return false;
  }
}

export async function markDepositRequestSucceeded(
  orderId: string,
  matchedTxId: string
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const cleanId = orderId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  const cleanTx = matchedTxId.trim().slice(0, 128);
  if (!cleanId || cleanTx.length < 6) return false;

  try {
    await updateDoc(doc(db, DEPOSIT_REQUESTS_COLLECTION, cleanId), {
      status: 'succeeded',
      matchedTxId: cleanTx,
      verifiedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}
