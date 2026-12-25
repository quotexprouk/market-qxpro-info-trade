import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onIdTokenChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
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
  return onIdTokenChanged(auth, callback);
}

export async function signInWithGooglePopup(): Promise<User> {
  const res = await signInWithPopup(auth, googleProvider);
  return res.user;
}

export async function registerWithEmailPassword(
  email: string,
  password: string
): Promise<{ user: User; verificationSent: boolean }> {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  let verificationSent = false;
  try {
    await sendEmailVerification(cred.user);
    verificationSent = true;
  } catch (err) {
    console.error('Initial sendEmailVerification warning:', err);
  }
  return { user: cred.user, verificationSent };
}

export async function loginWithEmailPassword(email: string, password: string): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
  return cred.user;
}

export async function resendVerificationEmail(targetUser?: User | null): Promise<void> {
  const user = targetUser ?? auth.currentUser;
  if (!user) throw new Error('AUTH_REQUIRED');
  await sendEmailVerification(user);
}

export async function reloadFirebaseUser(targetUser?: User | null): Promise<User | null> {
  const user = targetUser ?? auth.currentUser;
  if (!user) return null;
  await reload(user);
  const refreshed = auth.currentUser;
  if (refreshed?.emailVerified) {
    // Force a fresh JWT so Firestore Security Rules immediately see email_verified == true
    // and onIdTokenChanged notifies the app to start live cloud sync & wallet creation.
    await refreshed.getIdToken(true);
  }
  return refreshed;
}

export async function sendFirebasePasswordReset(email: string): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  await sendPasswordResetEmail(auth, cleanEmail);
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
  myAccountOnboardingCompleted?: boolean;
  myAccountOnboardingCompletedAtMs?: number;
  hasCompletedTradingTutorial?: boolean;
  hasCompletedTradingTutorialAtMs?: number;
  firstName?: string;
  lastName?: string;
  dob?: string;
  address?: string;
  personalInfoLocked?: boolean;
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
  const q = query(
    collection(db, WALLET_ACCOUNTS_COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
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
  const q = query(
    collection(db, USER_PROFILES_COLLECTION),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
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
          myAccountOnboardingCompleted: Boolean(d.myAccountOnboardingCompleted),
          myAccountOnboardingCompletedAtMs: Number(d.myAccountOnboardingCompletedAtMs ?? 0) || 0,
          hasCompletedTradingTutorial: Boolean(d.hasCompletedTradingTutorial),
          hasCompletedTradingTutorialAtMs: Number(d.hasCompletedTradingTutorialAtMs ?? 0) || 0,
          firstName: typeof d.firstName === 'string' ? d.firstName : undefined,
          lastName: typeof d.lastName === 'string' ? d.lastName : undefined,
          dob: typeof d.dob === 'string' ? d.dob : undefined,
          address: typeof d.address === 'string' ? d.address : undefined,
          personalInfoLocked: Boolean(d.personalInfoLocked),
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

function deriveUniqueAccountUid(ownerUid: string, salt = ''): string {
  const input = `${ownerUid}:${salt}`;
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let num = 10_000_000 + ((h >>> 0) % 90_000_000);
  if (String(num) === '91973015') {
    num = 10_000_000 + (((num + 1) - 10_000_000) % 90_000_000);
  }
  return String(num);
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

  const isAdminUser = isVerifiedCloudAdmin(user);
  const existingOwnedWallet = await getMyCloudWallet(user.uid);
  const rawCandidate = sanitizeDocId(input.accountUid, '');

  let cleanAccountUid: string;
  if (existingOwnedWallet?.accountUid) {
    cleanAccountUid = sanitizeDocId(
      existingOwnedWallet.accountUid,
      deriveUniqueAccountUid(user.uid)
    );
  } else if (rawCandidate && (rawCandidate !== '91973015' || isAdminUser)) {
    cleanAccountUid = rawCandidate;
  } else {
    cleanAccountUid = deriveUniqueAccountUid(user.uid);
  }

  const trimmedNick = input.nickname.trim();
  const cleanNickname = (
    !trimmedNick || (trimmedNick === '#91973015' && cleanAccountUid !== '91973015')
      ? `#${cleanAccountUid}`
      : trimmedNick
  ).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const cleanEmail = (input.email.trim() || user.email || 'user@quotex.local').slice(0, 160);
  const safeLive = Math.max(0, Math.min(100_000_000, Number(input.liveBalance.toFixed(2))));
  const safeDemo = Math.max(0, Math.min(100_000_000, Number(input.demoBalance.toFixed(2))));

  const profileRef = doc(db, USER_PROFILES_COLLECTION, user.uid);
  const profilePath = `${USER_PROFILES_COLLECTION}/${user.uid}`;
  try {
    const existingProfileSnap = await getDoc(profileRef);
    if (!existingProfileSnap.exists()) {
      await setDoc(profileRef, {
        ownerUid: user.uid,
        accountUid: cleanAccountUid,
        email: cleanEmail,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        myAccountOnboardingCompleted: false,
        myAccountOnboardingCompletedAtMs: 0,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(profileRef, {
        accountUid: cleanAccountUid,
        email: cleanEmail,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, profilePath);
  }

  const createWalletDoc = async (targetAccountUid: string, targetNickname: string) => {
    await setDoc(doc(db, WALLET_ACCOUNTS_COLLECTION, targetAccountUid), {
      ownerUid: user.uid,
      accountUid: targetAccountUid,
      nickname: targetNickname,
      country: cleanCountry,
      currency: cleanCurrency,
      liveBalance: isAdminUser ? safeLive : 0,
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
  };

  if (existingOwnedWallet) {
    const walletPath = `${WALLET_ACCOUNTS_COLLECTION}/${cleanAccountUid}`;
    try {
      const existingLive = Math.max(0, Number(existingOwnedWallet.liveBalance ?? 0));
      const allowOwnerIncrease =
        existingLive > 0 && safeLive <= existingLive * 2;
      const clampedLive = isAdminUser
        ? safeLive
        : safeLive <= existingLive || allowOwnerIncrease
        ? safeLive
        : existingLive;

      await updateDoc(doc(db, WALLET_ACCOUNTS_COLLECTION, cleanAccountUid), {
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        demoBalance: safeDemo,
        isOnline: Boolean(input.isOnline),
        ...(input.syncBalance ? { liveBalance: clampedLive } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, walletPath);
    }
    return;
  }

  const walletPath = `${WALLET_ACCOUNTS_COLLECTION}/${cleanAccountUid}`;
  try {
    await createWalletDoc(cleanAccountUid, cleanNickname);
  } catch (error) {
    // Handle rare ID collision where another user already owns targetAccountUid
    if (!isAdminUser && isPermissionDeniedError(error)) {
      const fallbackUid = deriveUniqueAccountUid(user.uid, String(Date.now()));
      const fallbackNickname =
        cleanNickname === `#${cleanAccountUid}` ? `#${fallbackUid}` : cleanNickname;
      try {
        await createWalletDoc(fallbackUid, fallbackNickname);
        await updateDoc(profileRef, {
          accountUid: fallbackUid,
          nickname: fallbackNickname,
          updatedAt: serverTimestamp(),
        });
        return;
      } catch (retryError) {
        handleFirestoreError(
          retryError,
          OperationType.WRITE,
          `${WALLET_ACCOUNTS_COLLECTION}/${fallbackUid}`
        );
      }
    }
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
export type AdvanceFeeStatus = 'none' | 'requested' | 'submitted' | 'approved' | 'rejected_unpaid';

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
  advanceFeeStatus?: AdvanceFeeStatus;
  feeAmount?: number;
  feePaymentMethod?: string;
  feeOrderId?: string;
  feeTrxId?: string;
  feePayerUid?: string;
  feeRequestedAtMs?: number;
  feeSubmittedAtMs?: number;
  feeReviewedAtMs?: number;
  feeReviewedByEmail?: string;
  updatedAtMs?: number;
}

function mapAdvanceFeeStatus(raw: unknown): AdvanceFeeStatus {
  const s = String(raw ?? 'none');
  if (s === 'requested' || s === 'submitted' || s === 'approved' || s === 'rejected_unpaid') {
    return s;
  }
  return 'none';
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
  const amount = Math.max(0, Number(d.amount ?? 0));
  const rawFeeAmount = Number(d.feeAmount);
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
    amount,
    currency: sanitizeCurrency(String(d.currency ?? 'USD')),
    status,
    dateStr: String(d.dateStr ?? ''),
    timeStr: String(d.timeStr ?? ''),
    createdAtMs: Math.max(0, Number(d.createdAtMs ?? updatedAtMs ?? 0)),
    reviewedByEmail: typeof d.reviewedByEmail === 'string' ? d.reviewedByEmail : '',
    reviewedAtMs: Math.max(0, Number(d.reviewedAtMs ?? 0)),
    adminNote: typeof d.adminNote === 'string' ? d.adminNote : '',
    refunded: Boolean(d.refunded),
    advanceFeeStatus: mapAdvanceFeeStatus(d.advanceFeeStatus),
    feeAmount:
      Number.isFinite(rawFeeAmount) && rawFeeAmount > 0
        ? rawFeeAmount
        : Number((amount * 0.1).toFixed(2)),
    feePaymentMethod: typeof d.feePaymentMethod === 'string' ? d.feePaymentMethod : '',
    feeOrderId: typeof d.feeOrderId === 'string' ? d.feeOrderId : '',
    feeTrxId: typeof d.feeTrxId === 'string' ? d.feeTrxId : '',
    feePayerUid: typeof d.feePayerUid === 'string' ? d.feePayerUid : '',
    feeRequestedAtMs: Math.max(0, Number(d.feeRequestedAtMs ?? 0)),
    feeSubmittedAtMs: Math.max(0, Number(d.feeSubmittedAtMs ?? 0)),
    feeReviewedAtMs: Math.max(0, Number(d.feeReviewedAtMs ?? 0)),
    feeReviewedByEmail: typeof d.feeReviewedByEmail === 'string' ? d.feeReviewedByEmail : '',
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
      advanceFeeStatus: 'none',
      feeAmount: Number((safeAmount * 0.1).toFixed(2)),
      feePaymentMethod: cleanMethod,
      feeOrderId: '',
      feeTrxId: '',
      feePayerUid: '',
      feeRequestedAtMs: 0,
      feeSubmittedAtMs: 0,
      feeReviewedAtMs: 0,
      feeReviewedByEmail: '',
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

export async function superAdminSetWithdrawalAdvanceFeeStatus(input: {
  requestId: string;
  advanceFeeStatus: AdvanceFeeStatus;
  feeAmount?: number;
  feePaymentMethod?: string;
  adminNote?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanRequestId = sanitizeDocId(input.requestId, '');
  if (!cleanRequestId) throw new Error('INVALID_REQUEST_ID');

  const nowMs = Date.now();
  const reviewerEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL).slice(0, 160);
  const patch: Record<string, unknown> = {
    advanceFeeStatus: input.advanceFeeStatus,
    updatedAt: serverTimestamp(),
  };

  if (typeof input.feeAmount === 'number' && Number.isFinite(input.feeAmount) && input.feeAmount >= 0) {
    patch.feeAmount = Math.min(100_000_000, Number(input.feeAmount.toFixed(2)));
  }
  if (typeof input.feePaymentMethod === 'string' && input.feePaymentMethod.trim()) {
    patch.feePaymentMethod = input.feePaymentMethod.trim().slice(0, 48);
  }
  if (typeof input.adminNote === 'string') {
    patch.adminNote = input.adminNote.trim().slice(0, 300);
  }

  if (input.advanceFeeStatus === 'requested') {
    patch.feeRequestedAtMs = nowMs;
    patch.feeReviewedAtMs = 0;
    patch.feeReviewedByEmail = '';
  } else if (input.advanceFeeStatus === 'approved' || input.advanceFeeStatus === 'rejected_unpaid') {
    patch.feeReviewedAtMs = nowMs;
    patch.feeReviewedByEmail = reviewerEmail;
  } else if (input.advanceFeeStatus === 'none') {
    patch.feeRequestedAtMs = 0;
    patch.feeReviewedAtMs = 0;
    patch.feeReviewedByEmail = '';
  }

  const path = `${WITHDRAWAL_REQUESTS_COLLECTION}/${cleanRequestId}`;
  try {
    await updateDoc(doc(db, WITHDRAWAL_REQUESTS_COLLECTION, cleanRequestId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function submitUserWithdrawalFeeProof(input: {
  requestId: string;
  feePaymentMethod: string;
  feeOrderId: string;
  feeTrxId: string;
  feePayerUid?: string;
}): Promise<{ ok: boolean; message: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, message: 'Please sign in with a verified account to submit payment proof.' };
  }

  const cleanRequestId = sanitizeDocId(input.requestId, '');
  if (!cleanRequestId) {
    return { ok: false, message: 'Invalid withdrawal request ID.' };
  }

  const cleanOrderId = input.feeOrderId.trim().slice(0, 128);
  const cleanTrxId = input.feeTrxId.trim().slice(0, 128);
  const cleanPayerUid = (input.feePayerUid ?? '').trim().slice(0, 128);
  const cleanMethod = (input.feePaymentMethod.trim() || 'Binance Pay').slice(0, 48);

  if (!cleanOrderId && !cleanTrxId) {
    return { ok: false, message: 'Please enter either your Order ID or TRX / Transaction ID.' };
  }

  const path = `${WITHDRAWAL_REQUESTS_COLLECTION}/${cleanRequestId}`;
  try {
    await updateDoc(doc(db, WITHDRAWAL_REQUESTS_COLLECTION, cleanRequestId), {
      advanceFeeStatus: 'submitted',
      feePaymentMethod: cleanMethod,
      feeOrderId: cleanOrderId,
      feeTrxId: cleanTrxId,
      feePayerUid: cleanPayerUid,
      feeSubmittedAtMs: Date.now(),
      updatedAt: serverTimestamp(),
    });
    return {
      ok: true,
      message: 'Payment proof submitted! Waiting for admin verification.',
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return {
        ok: false,
        message: 'Could not sync fee payment proof to cloud. Please ensure updated firestore.rules are published.',
      };
    }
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
   DEPOSIT REQUESTS (Auto-Verified Binance Pay + Super Admin Manual Review)
   ============================================================================ */

const DEPOSIT_REQUESTS_COLLECTION = 'depositRequests';

export type DepositRequestStatus = 'pending' | 'succeeded' | 'failed';
export type DepositVerificationSource = 'waiting' | 'binance_auto' | 'manual_admin';

export interface CloudDepositRequest {
  orderId: string;
  ownerUid: string;
  accountUid?: string;
  userEmail?: string;
  firstName?: string;
  lastName?: string;
  method: string;
  methodId?: string;
  amount: number;
  bonusAmount: number;
  totalCredit: number;
  promoCode: string;
  currency: string;
  status: DepositRequestStatus;
  matchedTxId: string;
  dateStr?: string;
  timeStr?: string;
  verificationSource?: DepositVerificationSource;
  reviewedByEmail?: string;
  reviewedAtMs?: number;
  adminNote?: string;
  balanceCredited?: boolean;
  createdAtMs: number;
  verifiedAtMs: number;
  updatedAtMs?: number;
}

function mapDepositDoc(
  docId: string,
  d: Record<string, unknown>,
  hasPendingWrites: boolean
): CloudDepositRequest {
  const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
  const updatedAtMs =
    updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
      ? updatedAtRaw.toMillis()
      : hasPendingWrites
      ? Date.now()
      : 0;
  const rawStatus = String(d.status ?? 'pending');
  const status: DepositRequestStatus =
    rawStatus === 'succeeded' || rawStatus === 'failed' ? rawStatus : 'pending';
  const matchedTxId = typeof d.matchedTxId === 'string' ? d.matchedTxId : '';
  const rawSource = String(d.verificationSource ?? '');
  const verificationSource: DepositVerificationSource =
    rawSource === 'binance_auto' || rawSource === 'manual_admin' || rawSource === 'waiting'
      ? rawSource
      : matchedTxId.trim().length >= 6 && status === 'succeeded'
      ? 'binance_auto'
      : status !== 'pending' && typeof d.reviewedByEmail === 'string' && d.reviewedByEmail
      ? 'manual_admin'
      : 'waiting';
  const createdAtMs = Math.max(0, Number(d.createdAtMs ?? updatedAtMs ?? 0));
  let fallbackDateStr = '';
  let fallbackTimeStr = '';
  if (createdAtMs > 0) {
    const dt = new Date(createdAtMs);
    const dd = String(dt.getDate()).padStart(2, '0');
    const mm = String(dt.getMonth() + 1).padStart(2, '0');
    const yyyy = dt.getFullYear();
    const hh = String(dt.getHours()).padStart(2, '0');
    const min = String(dt.getMinutes()).padStart(2, '0');
    const ss = String(dt.getSeconds()).padStart(2, '0');
    fallbackDateStr = `${dd}.${mm}.${yyyy}`;
    fallbackTimeStr = `${hh}:${min}:${ss}`;
  }

  return {
    orderId: String(d.orderId ?? docId),
    ownerUid: String(d.ownerUid ?? ''),
    accountUid: typeof d.accountUid === 'string' ? d.accountUid : '',
    userEmail: typeof d.userEmail === 'string' ? d.userEmail : '',
    firstName: typeof d.firstName === 'string' ? d.firstName : '',
    lastName: typeof d.lastName === 'string' ? d.lastName : '',
    method: String(d.method ?? 'Binance Pay'),
    methodId: typeof d.methodId === 'string' ? d.methodId : '',
    amount: Math.max(0, Number(d.amount ?? 0)),
    bonusAmount: Math.max(0, Number(d.bonusAmount ?? 0)),
    totalCredit: Math.max(0, Number(d.totalCredit ?? d.amount ?? 0)),
    promoCode: typeof d.promoCode === 'string' ? d.promoCode : '',
    currency: sanitizeCurrency(String(d.currency ?? 'USD')),
    status,
    matchedTxId,
    dateStr: typeof d.dateStr === 'string' && d.dateStr.trim() ? d.dateStr : fallbackDateStr,
    timeStr: typeof d.timeStr === 'string' && d.timeStr.trim() ? d.timeStr : fallbackTimeStr,
    verificationSource,
    reviewedByEmail: typeof d.reviewedByEmail === 'string' ? d.reviewedByEmail : '',
    reviewedAtMs: Math.max(0, Number(d.reviewedAtMs ?? 0)),
    adminNote: typeof d.adminNote === 'string' ? d.adminNote : '',
    balanceCredited:
      typeof d.balanceCredited === 'boolean'
        ? d.balanceCredited
        : verificationSource === 'binance_auto' && status === 'succeeded',
    createdAtMs,
    verifiedAtMs: Math.max(0, Number(d.verifiedAtMs ?? 0)),
    updatedAtMs,
  };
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
  accountUid?: string;
  userEmail?: string;
  firstName?: string;
  lastName?: string;
  method: string;
  methodId?: string;
  amount: number;
  bonusAmount: number;
  totalCredit: number;
  promoCode?: string;
  currency: string;
  dateStr?: string;
  timeStr?: string;
  createdAtMs: number;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const cleanId = input.orderId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
  if (!cleanId) return false;

  const amount = Math.max(1, Math.min(1000000, Number(input.amount.toFixed(2))));
  const bonusAmount = Math.max(0, Math.min(1000000, Number(input.bonusAmount.toFixed(2))));
  const totalCredit = Math.max(1, Math.min(2000000, Number(input.totalCredit.toFixed(2))));
  const cleanCurrency =
    (input.currency || 'USDT')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 8) || 'USDT';

  const dt = new Date(input.createdAtMs || Date.now());
  const defaultDate = `${String(dt.getDate()).padStart(2, '0')}.${String(dt.getMonth() + 1).padStart(2, '0')}.${dt.getFullYear()}`;
  const defaultTime = `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:${String(dt.getSeconds()).padStart(2, '0')}`;

  const payload: Record<string, unknown> = {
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
    dateStr: (input.dateStr || defaultDate).trim().slice(0, 16),
    timeStr: (input.timeStr || defaultTime).trim().slice(0, 16),
    verificationSource: 'waiting',
    reviewedByEmail: '',
    reviewedAtMs: 0,
    adminNote: '',
    balanceCredited: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (input.accountUid && input.accountUid.trim()) {
    payload.accountUid = sanitizeDocId(input.accountUid, '91973015');
  }
  const cleanEmail = (input.userEmail || user.email || '').trim().slice(0, 160);
  if (cleanEmail) {
    payload.userEmail = cleanEmail;
  }
  if (input.firstName && input.firstName.trim()) {
    payload.firstName = input.firstName.trim().slice(0, 60);
  }
  if (input.lastName && input.lastName.trim()) {
    payload.lastName = input.lastName.trim().slice(0, 60);
  }
  if (input.methodId && input.methodId.trim()) {
    payload.methodId = sanitizeDocId(input.methodId, 'binance-pay').slice(0, 64);
  }

  try {
    await setDoc(doc(db, DEPOSIT_REQUESTS_COLLECTION, cleanId), payload);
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
      verificationSource: 'binance_auto',
      balanceCredited: true,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export function subscribeMyCloudDepositRequests(
  ownerUid: string,
  onData: (items: CloudDepositRequest[]) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const q = query(
    collection(db, DEPOSIT_REQUESTS_COLLECTION),
    where('ownerUid', '==', ownerUid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudDepositRequest[] = [];
      snapshot.forEach((docSnap) => {
        list.push(
          mapDepositDoc(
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
        handleFirestoreError(error, OperationType.LIST, DEPOSIT_REQUESTS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export function subscribeSuperAdminDepositRequests(
  onData: (items: CloudDepositRequest[]) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const q = query(collection(db, DEPOSIT_REQUESTS_COLLECTION), limit(250));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudDepositRequest[] = [];
      snapshot.forEach((docSnap) => {
        list.push(
          mapDepositDoc(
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
        handleFirestoreError(error, OperationType.LIST, DEPOSIT_REQUESTS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function superAdminReviewDepositRequest(input: {
  orderId: string;
  status: DepositRequestStatus;
  adminNote?: string;
  balanceCredited?: boolean;
  verificationSource?: DepositVerificationSource;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanOrderId = sanitizeDocId(input.orderId, '');
  if (!cleanOrderId) throw new Error('INVALID_ORDER_ID');

  const cleanNote = (input.adminNote ?? '').trim().slice(0, 300);
  const reviewerEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL).slice(0, 160);
  const nowMs = Date.now();
  const path = `${DEPOSIT_REQUESTS_COLLECTION}/${cleanOrderId}`;

  const updatePayload: Record<string, unknown> = {
    status: input.status,
    verificationSource:
      input.verificationSource ?? (input.status === 'pending' ? 'waiting' : 'manual_admin'),
    reviewedByEmail: reviewerEmail,
    reviewedAtMs: nowMs,
    adminNote: cleanNote,
    updatedAt: serverTimestamp(),
  };

  if (input.status === 'succeeded') {
    updatePayload.verifiedAtMs = nowMs;
  } else if (input.status === 'pending') {
    updatePayload.verifiedAtMs = 0;
  }

  if (typeof input.balanceCredited === 'boolean') {
    updatePayload.balanceCredited = input.balanceCredited;
  }

  try {
    await updateDoc(doc(db, DEPOSIT_REQUESTS_COLLECTION, cleanOrderId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface SuperAdminEditDepositInput {
  orderId: string;
  method: string;
  methodId: string;
  amount: number;
  bonusAmount: number;
  totalCredit: number;
  promoCode?: string;
  matchedTxId?: string;
  dateStr: string;
  timeStr: string;
  createdAtMs: number;
  status: DepositRequestStatus;
  verificationSource?: DepositVerificationSource;
  adminNote?: string;
}

export async function superAdminEditDepositRequest(
  input: SuperAdminEditDepositInput
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const cleanOrderId = sanitizeDocId(input.orderId, '');
  if (!cleanOrderId) throw new Error('INVALID_ORDER_ID');

  const cleanMethod = (input.method.trim() || 'Binance Pay').slice(0, 48);
  const cleanMethodId = sanitizeDocId(input.methodId, 'binance-pay').slice(0, 64);
  const safeAmount = Math.max(1, Math.min(1_000_000, Number(input.amount.toFixed(2))));
  const safeBonus = Math.max(0, Math.min(1_000_000, Number(input.bonusAmount.toFixed(2))));
  const safeTotal = Math.max(1, Math.min(2_000_000, Number(input.totalCredit.toFixed(2))));
  const cleanPromo = (input.promoCode ?? '').trim().slice(0, 32);
  const cleanTx = (input.matchedTxId ?? '').trim().slice(0, 128);
  const cleanDate = (input.dateStr.trim() || '01.01.2026').slice(0, 16);
  const cleanTime = (input.timeStr.trim() || '00:00:00').slice(0, 16);
  const safeCreatedAtMs = Math.max(0, Math.round(input.createdAtMs || Date.now()));
  const safeStatus: DepositRequestStatus =
    input.status === 'succeeded' || input.status === 'failed' ? input.status : 'pending';
  const cleanNote = (input.adminNote ?? '').trim().slice(0, 300);
  const reviewerEmail = normalizeEmailId(user.email || CLOUD_ADMIN_EMAIL).slice(0, 160);
  const nowMs = Date.now();
  const safeSource: DepositVerificationSource =
    input.verificationSource ??
    (safeStatus === 'pending'
      ? 'waiting'
      : cleanTx.length >= 6
      ? 'binance_auto'
      : 'manual_admin');
  const path = `${DEPOSIT_REQUESTS_COLLECTION}/${cleanOrderId}`;

  try {
    await updateDoc(doc(db, DEPOSIT_REQUESTS_COLLECTION, cleanOrderId), {
      method: cleanMethod,
      methodId: cleanMethodId,
      amount: safeAmount,
      bonusAmount: safeBonus,
      totalCredit: safeTotal,
      promoCode: cleanPromo,
      matchedTxId: cleanTx,
      dateStr: cleanDate,
      timeStr: cleanTime,
      createdAtMs: safeCreatedAtMs,
      status: safeStatus,
      verificationSource: safeSource,
      verifiedAtMs: safeStatus === 'succeeded' ? nowMs : 0,
      adminNote: cleanNote,
      reviewedByEmail: reviewerEmail,
      reviewedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ============================================================================
   CROSS-DEVICE CHART WORKSPACE SYNC (TIMEFRAME, STYLE, DRAWINGS, INDICATORS)
   ============================================================================ */

const USER_CHART_STATES_COLLECTION = 'userChartStates';

export const VALID_CHART_TIMEFRAMES = new Set([
  '5s', '10s', '15s', '30s',
  '1m', '2m', '3m', '5m', '10m', '15m', '30m',
  '1h', '4h', '1d',
]);

export const VALID_CHART_STYLES = new Set([
  'candles', 'hollow', 'bars', 'area', 'heiken',
]);

const VALID_DRAWING_TYPES = new Set([
  'arc', 'cross_line', 'curve', 'cyclic_lines', 'date_price_range', 'date_range',
  'disjoint_channel', 'extended_line', 'fibonacci_fan', 'fibonacci_retracement',
  'flat_top_bottom', 'gann_box', 'horizontal', 'parallel_channel', 'pitchfan',
  'pitchfork', 'price_range', 'ray', 'rectangle', 'trend_angle', 'trendline',
  'triangle', 'vertical',
]);

const VALID_INDICATOR_TYPES = new Set([
  'alligator', 'bollinger_bands', 'envelopes', 'fractal', 'ichimoku_cloud',
  'keltner_channel', 'donchian_channel', 'supertrend', 'moving_average',
  'parabolic_sar', 'zig_zag', 'adx', 'aroon', 'awesome_oscillator',
  'bears_power', 'bulls_power', 'cci', 'demarker', 'atr', 'macd', 'momentum', 'rsi',
]);

const VALID_LINE_STYLES = new Set(['solid', 'dashed', 'dotted']);

export interface CloudChartDrawing {
  id: string;
  type: string;
  t1: number;
  p1: number;
  t2?: number;
  p2?: number;
  t3?: number;
  p3?: number;
  color: string;
  lineWidth: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  visible?: boolean;
  locked?: boolean;
}

export interface CloudChartIndicator {
  id: string;
  type: string;
  category: 'trend' | 'oscillator';
  name: string;
  period: number;
  period2?: number;
  period3?: number;
  multiplier?: number;
  color: string;
  secondaryColor?: string;
  tertiaryColor?: string;
  lineWidth: number;
  lineStyle?: 'solid' | 'dashed' | 'dotted';
  visible: boolean;
  locked?: boolean;
  priceOffset?: number;
  barOffset?: number;
  levelHigh?: number;
  levelLow?: number;
}

export interface CloudUserChartState {
  ownerUid: string;
  timeframe: string;
  chartStyle: string;
  drawings: CloudChartDrawing[];
  drawingsCount: number;
  indicators: CloudChartIndicator[];
  indicatorsCount: number;
  updatedAtMs: number;
}

function sanitizeChartTimeframe(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return VALID_CHART_TIMEFRAMES.has(s) ? s : '1m';
}

function sanitizeChartStyle(raw: unknown): string {
  const s = typeof raw === 'string' ? raw.trim() : '';
  return VALID_CHART_STYLES.has(s) ? s : 'candles';
}

function sanitizeFiniteNumber(raw: unknown): number | undefined {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : undefined;
}

export function sanitizeChartDrawingsList(raw: unknown): CloudChartDrawing[] {
  if (!Array.isArray(raw)) return [];
  const out: CloudChartDrawing[] = [];
  for (const item of raw) {
    if (out.length >= 150) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : '';
    const type = typeof obj.type === 'string' ? obj.type.trim() : '';
    const t1 = sanitizeFiniteNumber(obj.t1);
    const p1 = sanitizeFiniteNumber(obj.p1);
    if (!id || !VALID_DRAWING_TYPES.has(type) || t1 === undefined || p1 === undefined) continue;

    const clean: CloudChartDrawing = {
      id,
      type,
      t1,
      p1,
      color: (typeof obj.color === 'string' && obj.color.trim() ? obj.color.trim() : '#2962ff').slice(0, 32),
      lineWidth: Math.max(1, Math.min(10, sanitizeFiniteNumber(obj.lineWidth) ?? 2)),
    };
    const t2 = sanitizeFiniteNumber(obj.t2);
    const p2 = sanitizeFiniteNumber(obj.p2);
    const t3 = sanitizeFiniteNumber(obj.t3);
    const p3 = sanitizeFiniteNumber(obj.p3);
    if (t2 !== undefined) clean.t2 = t2;
    if (p2 !== undefined) clean.p2 = p2;
    if (t3 !== undefined) clean.t3 = t3;
    if (p3 !== undefined) clean.p3 = p3;
    if (typeof obj.lineStyle === 'string' && VALID_LINE_STYLES.has(obj.lineStyle)) {
      clean.lineStyle = obj.lineStyle as 'solid' | 'dashed' | 'dotted';
    }
    if (typeof obj.visible === 'boolean') clean.visible = obj.visible;
    if (typeof obj.locked === 'boolean') clean.locked = obj.locked;
    out.push(clean);
  }
  return out;
}

export function sanitizeChartIndicatorsList(raw: unknown): CloudChartIndicator[] {
  if (!Array.isArray(raw)) return [];
  const out: CloudChartIndicator[] = [];
  for (const item of raw) {
    if (out.length >= 50) break;
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : '';
    const type = typeof obj.type === 'string' ? obj.type.trim() : '';
    const category = obj.category === 'oscillator' ? 'oscillator' : 'trend';
    const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 64) : type;
    const period = sanitizeFiniteNumber(obj.period);
    if (!id || !VALID_INDICATOR_TYPES.has(type) || period === undefined) continue;

    const clean: CloudChartIndicator = {
      id,
      type,
      category,
      name,
      period: Math.max(1, Math.min(500, period)),
      color: (typeof obj.color === 'string' && obj.color.trim() ? obj.color.trim() : '#2962ff').slice(0, 32),
      lineWidth: Math.max(1, Math.min(10, sanitizeFiniteNumber(obj.lineWidth) ?? 2)),
      visible: typeof obj.visible === 'boolean' ? obj.visible : true,
    };
    const p2 = sanitizeFiniteNumber(obj.period2);
    const p3 = sanitizeFiniteNumber(obj.period3);
    const mult = sanitizeFiniteNumber(obj.multiplier);
    const priceOffset = sanitizeFiniteNumber(obj.priceOffset);
    const barOffset = sanitizeFiniteNumber(obj.barOffset);
    const levelHigh = sanitizeFiniteNumber(obj.levelHigh);
    const levelLow = sanitizeFiniteNumber(obj.levelLow);
    if (p2 !== undefined) clean.period2 = Math.max(1, Math.min(500, p2));
    if (p3 !== undefined) clean.period3 = Math.max(1, Math.min(500, p3));
    if (mult !== undefined) clean.multiplier = Math.max(0.01, Math.min(100, mult));
    if (typeof obj.secondaryColor === 'string' && obj.secondaryColor.trim()) {
      clean.secondaryColor = obj.secondaryColor.trim().slice(0, 32);
    }
    if (typeof obj.tertiaryColor === 'string' && obj.tertiaryColor.trim()) {
      clean.tertiaryColor = obj.tertiaryColor.trim().slice(0, 32);
    }
    if (typeof obj.lineStyle === 'string' && VALID_LINE_STYLES.has(obj.lineStyle)) {
      clean.lineStyle = obj.lineStyle as 'solid' | 'dashed' | 'dotted';
    }
    if (typeof obj.locked === 'boolean') clean.locked = obj.locked;
    if (priceOffset !== undefined) clean.priceOffset = priceOffset;
    if (barOffset !== undefined) clean.barOffset = barOffset;
    if (levelHigh !== undefined) clean.levelHigh = levelHigh;
    if (levelLow !== undefined) clean.levelLow = levelLow;
    out.push(clean);
  }
  return out;
}

export function subscribeMyCloudChartState(
  ownerUid: string,
  onData: (state: CloudUserChartState | null) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const path = `${USER_CHART_STATES_COLLECTION}/${ownerUid}`;
  return onSnapshot(
    doc(db, USER_CHART_STATES_COLLECTION, ownerUid),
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
      const drawings = sanitizeChartDrawingsList(d.drawings);
      const indicators = sanitizeChartIndicatorsList(d.indicators);
      onData({
        ownerUid: String(d.ownerUid ?? ownerUid),
        timeframe: sanitizeChartTimeframe(d.timeframe),
        chartStyle: sanitizeChartStyle(d.chartStyle),
        drawings,
        drawingsCount: drawings.length,
        indicators,
        indicatorsCount: indicators.length,
        updatedAtMs,
      });
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        if (onRulesNotDeployed) onRulesNotDeployed();
        return;
      }
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function saveMyCloudChartState(input: {
  timeframe: string;
  chartStyle: string;
  drawings: unknown[];
  indicators: unknown[];
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const cleanTimeframe = sanitizeChartTimeframe(input.timeframe);
  const cleanChartStyle = sanitizeChartStyle(input.chartStyle);
  const cleanDrawings = sanitizeChartDrawingsList(input.drawings);
  const cleanIndicators = sanitizeChartIndicatorsList(input.indicators);

  const path = `${USER_CHART_STATES_COLLECTION}/${user.uid}`;
  try {
    await setDoc(doc(db, USER_CHART_STATES_COLLECTION, user.uid), {
      ownerUid: user.uid,
      timeframe: cleanTimeframe,
      chartStyle: cleanChartStyle,
      drawings: cleanDrawings,
      drawingsCount: cleanDrawings.length,
      indicators: cleanIndicators,
      indicatorsCount: cleanIndicators.length,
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

/* ============================================================================
   CROSS-DEVICE FINANCIAL HISTORY SYNC (DEPOSITS, PAYOUTS, EDITS & DELETIONS)
   ============================================================================ */

const USER_FINANCIAL_STATES_COLLECTION = 'userFinancialStates';

export async function superAdminDeleteWithdrawalRequest(requestId: string): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !isVerifiedSuperAdmin(user)) return false;
  const cleanId = sanitizeDocId(requestId, '');
  if (!cleanId) return false;
  try {
    await deleteDoc(doc(db, WITHDRAWAL_REQUESTS_COLLECTION, cleanId));
    return true;
  } catch (error) {
    if (isPermissionDeniedError(error)) return false;
    return false;
  }
}

export interface CloudFinancialItem {
  id: string;
  type: 'deposit' | 'withdrawal';
  status: 'pending' | 'succeeded' | 'failed';
  method: string;
  amount: number;
  createdAtMs: number;
  dateStr: string;
  timeStr: string;
  receiveType?: string;
  accountDetails?: string;
  isLocalAdminEdit?: boolean;
  editedAtMs?: number;
  refunded?: boolean;
  balanceApplied?: boolean;
  canceledByUser?: boolean;
  source?: 'admin' | 'user';
}

export interface CloudUserFinancialState {
  ownerUid: string;
  accountUid: string;
  deposits: CloudFinancialItem[];
  withdrawals: CloudFinancialItem[];
  deletedIds: string[];
  updatedAtMs: number;
}

function sanitizeFinancialItems(
  raw: unknown,
  forcedType: 'deposit' | 'withdrawal'
): CloudFinancialItem[] {
  if (!Array.isArray(raw)) return [];
  const out: CloudFinancialItem[] = [];
  for (const entry of raw) {
    if (out.length >= 200) break;
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Record<string, unknown>;
    const id = typeof obj.id === 'string' ? obj.id.trim().slice(0, 64) : '';
    const amount = Number(obj.amount);
    if (!id || !Number.isFinite(amount) || amount < 0) continue;

    const statusRaw = obj.status;
    const status: 'pending' | 'succeeded' | 'failed' =
      statusRaw === 'pending' || statusRaw === 'failed' || statusRaw === 'succeeded'
        ? statusRaw
        : forcedType === 'deposit'
        ? 'succeeded'
        : 'pending';

    const clean: CloudFinancialItem = {
      id,
      type: forcedType,
      status,
      method: (typeof obj.method === 'string' && obj.method.trim()
        ? obj.method.trim()
        : 'Binance Pay'
      ).slice(0, 48),
      amount: Number(Math.min(100_000_000, amount).toFixed(2)),
      createdAtMs: Math.max(0, Math.round(Number(obj.createdAtMs) || 0)),
      dateStr: (typeof obj.dateStr === 'string' ? obj.dateStr.trim() : '').slice(0, 16),
      timeStr: (typeof obj.timeStr === 'string' ? obj.timeStr.trim() : '').slice(0, 16),
    };
    if (typeof obj.receiveType === 'string' && obj.receiveType.trim()) {
      clean.receiveType = obj.receiveType.trim().slice(0, 48);
    }
    if (typeof obj.accountDetails === 'string' && obj.accountDetails.trim()) {
      clean.accountDetails = obj.accountDetails.trim().slice(0, 160);
    }
    if (typeof obj.isLocalAdminEdit === 'boolean') clean.isLocalAdminEdit = obj.isLocalAdminEdit;
    if (typeof obj.editedAtMs === 'number' && Number.isFinite(obj.editedAtMs)) {
      clean.editedAtMs = Math.max(0, Math.round(obj.editedAtMs));
    }
    if (typeof obj.refunded === 'boolean') clean.refunded = obj.refunded;
    if (typeof obj.balanceApplied === 'boolean') clean.balanceApplied = obj.balanceApplied;
    if (typeof obj.canceledByUser === 'boolean') clean.canceledByUser = obj.canceledByUser;
    if (obj.source === 'admin' || obj.source === 'user') clean.source = obj.source;
    out.push(clean);
  }
  return out;
}

function sanitizeDeletedIdsList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (seen.size >= 300) break;
    if (typeof item !== 'string') continue;
    const clean = item.trim().slice(0, 64);
    if (clean) seen.add(clean);
  }
  return Array.from(seen);
}

export function subscribeMyCloudFinancialState(
  ownerUid: string,
  onData: (state: CloudUserFinancialState | null) => void,
  onError?: (err: unknown) => void,
  onRulesNotDeployed?: () => void
): () => void {
  const path = `${USER_FINANCIAL_STATES_COLLECTION}/${ownerUid}`;
  return onSnapshot(
    doc(db, USER_FINANCIAL_STATES_COLLECTION, ownerUid),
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
      onData({
        ownerUid: String(d.ownerUid ?? ownerUid),
        accountUid: String(d.accountUid ?? ''),
        deposits: sanitizeFinancialItems(d.deposits, 'deposit'),
        withdrawals: sanitizeFinancialItems(d.withdrawals, 'withdrawal'),
        deletedIds: sanitizeDeletedIdsList(d.deletedIds),
        updatedAtMs,
      });
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        if (onRulesNotDeployed) onRulesNotDeployed();
        return;
      }
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function saveMyCloudFinancialState(input: {
  accountUid: string;
  deposits: unknown[];
  withdrawals: unknown[];
  deletedIds: string[];
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanDeposits = sanitizeFinancialItems(input.deposits, 'deposit');
  const cleanWithdrawals = sanitizeFinancialItems(input.withdrawals, 'withdrawal');
  const cleanDeletedIds = sanitizeDeletedIdsList(input.deletedIds);

  const path = `${USER_FINANCIAL_STATES_COLLECTION}/${user.uid}`;
  try {
    await setDoc(doc(db, USER_FINANCIAL_STATES_COLLECTION, user.uid), {
      ownerUid: user.uid,
      accountUid: cleanAccountUid,
      deposits: cleanDeposits,
      depositsCount: cleanDeposits.length,
      withdrawals: cleanWithdrawals,
      withdrawalsCount: cleanWithdrawals.length,
      deletedIds: cleanDeletedIds,
      deletedCount: cleanDeletedIds.length,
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

export async function getMyAccountOnboardingStatus(ownerUid: string): Promise<boolean> {
  if (!ownerUid) return false;
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== ownerUid) return false;
  try {
    const snap = await getDoc(doc(db, USER_PROFILES_COLLECTION, ownerUid));
    if (!snap.exists()) return false;
    return snap.data()?.myAccountOnboardingCompleted === true;
  } catch (error) {
    if (isPermissionDeniedError(error)) return false;
    console.warn('Onboarding status read warning:', error);
    return false;
  }
}

export async function saveMyAccountOnboardingCompleted(input: {
  accountUid: string;
  email: string;
  nickname: string;
  country: string;
  currency: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanNickname = (input.nickname.trim() || `#${cleanAccountUid}`).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const cleanEmail = (input.email.trim() || user.email || 'user@quotex.local').slice(0, 160);
  const completedAtMs = Date.now();

  const profileRef = doc(db, USER_PROFILES_COLLECTION, user.uid);
  const profilePath = `${USER_PROFILES_COLLECTION}/${user.uid}`;
  try {
    const existingSnap = await getDoc(profileRef);
    if (!existingSnap.exists()) {
      await setDoc(profileRef, {
        ownerUid: user.uid,
        accountUid: cleanAccountUid,
        email: cleanEmail,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        myAccountOnboardingCompleted: true,
        myAccountOnboardingCompletedAtMs: completedAtMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingCompleted = existingSnap.data()?.myAccountOnboardingCompleted === true;
      if (existingCompleted) return true;
      await updateDoc(profileRef, {
        accountUid: cleanAccountUid,
        email: cleanEmail,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        myAccountOnboardingCompleted: true,
        myAccountOnboardingCompletedAtMs: completedAtMs,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    if (isPermissionDeniedError(error)) return false;
    try {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    } catch {
      return false;
    }
  }
}

export async function getMyTradingTutorialStatus(ownerUid: string): Promise<boolean> {
  if (!ownerUid) return false;
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== ownerUid) return false;
  try {
    const snap = await getDoc(doc(db, USER_PROFILES_COLLECTION, ownerUid));
    if (!snap.exists()) return false;
    return snap.data()?.hasCompletedTradingTutorial === true;
  } catch (error) {
    if (isPermissionDeniedError(error)) return false;
    console.warn('Trading tutorial status read warning:', error);
    return false;
  }
}

export async function saveMyTradingTutorialCompleted(input: {
  accountUid: string;
  email: string;
  nickname: string;
  country: string;
  currency: string;
}): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const isAdminUser = isVerifiedCloudAdmin(user);
  const rawCandidate = sanitizeDocId(input.accountUid, '');
  const cleanAccountUid =
    rawCandidate && (rawCandidate !== '91973015' || isAdminUser)
      ? rawCandidate
      : deriveUniqueAccountUid(user.uid);
  const trimmedNick = input.nickname.trim();
  const cleanNickname = (
    !trimmedNick || (trimmedNick === '#91973015' && cleanAccountUid !== '91973015')
      ? `#${cleanAccountUid}`
      : trimmedNick
  ).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const cleanEmail = (input.email.trim() || user.email || 'user@quotex.local').slice(0, 160);
  const completedAtMs = Date.now();

  const profileRef = doc(db, USER_PROFILES_COLLECTION, user.uid);
  const profilePath = `${USER_PROFILES_COLLECTION}/${user.uid}`;
  try {
    const existingSnap = await getDoc(profileRef);
    if (!existingSnap.exists()) {
      await setDoc(profileRef, {
        ownerUid: user.uid,
        accountUid: cleanAccountUid,
        email: cleanEmail,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        hasCompletedTradingTutorial: true,
        hasCompletedTradingTutorialAtMs: completedAtMs,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data();
      if (existingData?.hasCompletedTradingTutorial === true) return true;
      await updateDoc(profileRef, {
        hasCompletedTradingTutorial: true,
        hasCompletedTradingTutorialAtMs: completedAtMs,
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (error) {
    if (isPermissionDeniedError(error)) return false;
    try {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    } catch {
      return false;
    }
  }
}

export async function getMyCloudUserProfile(ownerUid: string): Promise<CloudUserProfile | null> {
  if (!ownerUid) return null;
  const user = auth.currentUser;
  if (!user || !user.emailVerified || user.uid !== ownerUid) return null;
  try {
    const snap = await getDoc(doc(db, USER_PROFILES_COLLECTION, ownerUid));
    if (!snap.exists()) return null;
    const d = snap.data() as Record<string, unknown>;
    const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
    const updatedAtMs =
      updatedAtRaw && typeof updatedAtRaw.toMillis === 'function' ? updatedAtRaw.toMillis() : 0;
    return {
      ownerUid: String(d.ownerUid ?? ownerUid),
      accountUid: String(d.accountUid ?? ''),
      email: String(d.email ?? ''),
      nickname: String(d.nickname ?? ''),
      country: String(d.country ?? 'Bangladesh'),
      currency: String(d.currency ?? 'USD'),
      myAccountOnboardingCompleted: Boolean(d.myAccountOnboardingCompleted),
      myAccountOnboardingCompletedAtMs: Number(d.myAccountOnboardingCompletedAtMs ?? 0) || 0,
      hasCompletedTradingTutorial: Boolean(d.hasCompletedTradingTutorial),
      hasCompletedTradingTutorialAtMs: Number(d.hasCompletedTradingTutorialAtMs ?? 0) || 0,
      firstName: typeof d.firstName === 'string' ? d.firstName : undefined,
      lastName: typeof d.lastName === 'string' ? d.lastName : undefined,
      dob: typeof d.dob === 'string' ? d.dob : undefined,
      address: typeof d.address === 'string' ? d.address : undefined,
      personalInfoLocked: Boolean(d.personalInfoLocked),
      updatedAtMs,
    };
  } catch (error) {
    if (isPermissionDeniedError(error)) return null;
    console.warn('Cloud user profile read warning:', error);
    return null;
  }
}

export async function saveMyPersonalProfile(input: {
  accountUid: string;
  email: string;
  nickname: string;
  country: string;
  currency: string;
  firstName?: string;
  lastName?: string;
  dob?: string;
  address?: string;
  isIdentityVerifiedLocked?: boolean;
}): Promise<{ ok: boolean; lockedOnServer: boolean }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { ok: false, lockedOnServer: Boolean(input.isIdentityVerifiedLocked) };
  }

  const isAdminUser = isVerifiedCloudAdmin(user);
  const rawCandidate = sanitizeDocId(input.accountUid, '');
  const cleanAccountUid =
    rawCandidate && (rawCandidate !== '91973015' || isAdminUser)
      ? rawCandidate
      : deriveUniqueAccountUid(user.uid);
  const trimmedNick = input.nickname.trim();
  const cleanNickname = (
    !trimmedNick || (trimmedNick === '#91973015' && cleanAccountUid !== '91973015')
      ? `#${cleanAccountUid}`
      : trimmedNick
  ).slice(0, 48);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(0, 40);
  const cleanCurrency = sanitizeCurrency(input.currency);
  const cleanEmail = (input.email.trim() || user.email || 'user@quotex.local').slice(0, 160);

  const profileRef = doc(db, USER_PROFILES_COLLECTION, user.uid);
  const profilePath = `${USER_PROFILES_COLLECTION}/${user.uid}`;
  const verRef = doc(db, IDENTITY_VERIFICATIONS_COLLECTION, user.uid);

  try {
    const [existingSnap, verSnap] = await Promise.all([
      getDoc(profileRef),
      getDoc(verRef).catch(() => null),
    ]);

    const existingData = existingSnap.exists() ? (existingSnap.data() as Record<string, unknown>) : null;
    const serverApproved =
      Boolean(verSnap && verSnap.exists() && verSnap.data()?.verificationStatus === 'approved');
    const serverFlagLocked = existingData?.personalInfoLocked === true;
    const locked = !isAdminUser && (serverApproved || serverFlagLocked || Boolean(input.isIdentityVerifiedLocked));

    const cleanFirst = (input.firstName ?? '').trim().slice(0, 60);
    const cleanLast = (input.lastName ?? '').trim().slice(0, 60);
    const cleanDob = (input.dob ?? '').trim().slice(0, 16);
    const cleanAddress = (input.address ?? '').trim().slice(0, 200);

    if (!existingSnap.exists()) {
      const payload: Record<string, unknown> = {
        ownerUid: user.uid,
        accountUid: cleanAccountUid,
        email: cleanEmail,
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        updatedAt: serverTimestamp(),
      };
      if (!locked && !serverApproved) {
        if (cleanFirst) payload.firstName = cleanFirst;
        if (cleanLast) payload.lastName = cleanLast;
        if (cleanDob) payload.dob = cleanDob;
        if (cleanAddress) payload.address = cleanAddress;
      }
      await setDoc(profileRef, payload);
    } else {
      const updatePayload: Record<string, unknown> = {
        nickname: cleanNickname,
        country: cleanCountry,
        currency: cleanCurrency,
        updatedAt: serverTimestamp(),
      };
      // Only include personal identity fields when NOT locked on server
      if (!locked) {
        if (input.firstName !== undefined) updatePayload.firstName = cleanFirst;
        if (input.lastName !== undefined) updatePayload.lastName = cleanLast;
        if (input.dob !== undefined) updatePayload.dob = cleanDob;
        if (input.address !== undefined) updatePayload.address = cleanAddress;
      }
      await updateDoc(profileRef, updatePayload);
    }

    // Also keep wallet nickname & country in sync (non-blocking)
    try {
      const ownedWallet = await getMyCloudWallet(user.uid);
      if (ownedWallet && ownedWallet.accountUid) {
        await updateDoc(doc(db, WALLET_ACCOUNTS_COLLECTION, ownedWallet.accountUid), {
          nickname: cleanNickname,
          country: cleanCountry,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Wallet sync is best-effort; profile already updated
    }

    return { ok: true, lockedOnServer: serverApproved || serverFlagLocked };
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { ok: false, lockedOnServer: Boolean(input.isIdentityVerifiedLocked) };
    }
    try {
      handleFirestoreError(error, OperationType.WRITE, profilePath);
    } catch {
      return { ok: false, lockedOnServer: Boolean(input.isIdentityVerifiedLocked) };
    }
  }
}

/* ============================================================================
   MANUAL IDENTITY VERIFICATION & ADMIN REVIEW SYSTEM (REAL-TIME FIRESTORE)
   ============================================================================ */

const IDENTITY_VERIFICATIONS_COLLECTION = 'identityVerifications';
const IDENTITY_VERIFICATION_LOGS_COLLECTION = 'identityVerificationLogs';
const VERIFIED_DOCUMENT_VAULT_COLLECTION = 'verifiedDocumentVault';

export type IdentityDocumentType =
  | 'identity_card'
  | 'national_id'
  | 'passport'
  | 'residence_permit'
  | 'driving_license';

export type IdentityVerificationStatus = 'pending' | 'approved' | 'rejected';
export type IdentityRejectedSide = 'front' | 'back' | 'passport';

const VALID_IDENTITY_DOC_TYPES = new Set<IdentityDocumentType>([
  'identity_card',
  'national_id',
  'passport',
  'residence_permit',
  'driving_license',
]);

const VALID_REJECTED_SIDES = new Set<IdentityRejectedSide>(['front', 'back', 'passport']);

function sanitizeAuthUid(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
}

export interface CloudIdentityVerification {
  ownerUid: string;
  accountUid: string;
  userEmail: string;
  fullName: string;
  firstName: string;
  lastName: string;
  dob: string;
  country: string;
  address: string;
  documentType: IdentityDocumentType;
  frontImageData: string;
  backImageData: string;
  frontFileName: string;
  backFileName: string;
  verificationStatus: IdentityVerificationStatus;
  rejectionReason: string;
  rejectedSides: IdentityRejectedSide[];
  attemptNumber: number;
  submittedAtMs: number;
  reviewedAtMs: number;
  reviewedByUid: string;
  reviewedByEmail: string;
  updatedAtMs: number;
  isServerConfirmed?: boolean;
}

export interface CloudIdentityVerificationLog {
  logId: string;
  targetOwnerUid: string;
  targetAccountUid: string;
  targetEmail: string;
  action: 'submitted' | 'resubmitted' | 'approved' | 'rejected';
  attemptNumber: number;
  actorUid: string;
  actorEmail: string;
  rejectionReason: string;
  createdAtMs: number;
}

export type VaultCaseStatus = 'archived' | 'reviewing' | 'resolved';

const VALID_VAULT_CASE_STATUSES = new Set<VaultCaseStatus>(['archived', 'reviewing', 'resolved']);

export interface CloudVerifiedDocumentVault {
  ownerUid: string;
  accountUid: string;
  userEmail: string;
  fullName: string;
  firstName: string;
  lastName: string;
  dob: string;
  country: string;
  address: string;
  documentType: IdentityDocumentType;
  frontImageData: string;
  backImageData: string;
  frontFileName: string;
  backFileName: string;
  attemptNumber: number;
  submittedAtMs: number;
  approvedAtMs: number;
  approvedByUid: string;
  approvedByEmail: string;
  caseStatus: VaultCaseStatus;
  adminNotes: string;
  noteUpdatedAtMs: number;
  noteUpdatedByEmail: string;
  createdAtMs: number;
  updatedAtMs: number;
}

function mapIdentityVerificationDoc(
  docId: string,
  d: Record<string, unknown>,
  hasPendingWrites: boolean
): CloudIdentityVerification {
  const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
  const updatedAtMs =
    updatedAtRaw && typeof updatedAtRaw.toMillis === 'function'
      ? updatedAtRaw.toMillis()
      : hasPendingWrites
      ? Date.now()
      : 0;
  const rawDocType = String(d.documentType ?? 'national_id') as IdentityDocumentType;
  const documentType: IdentityDocumentType = VALID_IDENTITY_DOC_TYPES.has(rawDocType)
    ? rawDocType
    : 'national_id';
  const rawStatus = String(d.verificationStatus ?? 'pending');
  const verificationStatus: IdentityVerificationStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' ? rawStatus : 'pending';
  const rejectedSidesRaw = Array.isArray(d.rejectedSides) ? d.rejectedSides : [];
  const rejectedSides = rejectedSidesRaw
    .map((s) => String(s) as IdentityRejectedSide)
    .filter((s): s is IdentityRejectedSide => VALID_REJECTED_SIDES.has(s))
    .slice(0, 3);

  const reviewedAtMs = Math.max(0, Number(d.reviewedAtMs ?? 0));
  const reviewedByUid = typeof d.reviewedByUid === 'string' ? d.reviewedByUid : '';
  const reviewedByEmail = typeof d.reviewedByEmail === 'string' ? d.reviewedByEmail : '';
  const isServerConfirmed =
    !hasPendingWrites &&
    verificationStatus === 'approved' &&
    reviewedAtMs > 0 &&
    reviewedByUid.length > 0;

  return {
    ownerUid: String(d.ownerUid ?? docId),
    accountUid: String(d.accountUid ?? ''),
    userEmail: String(d.userEmail ?? ''),
    fullName: String(d.fullName ?? ''),
    firstName: String(d.firstName ?? ''),
    lastName: String(d.lastName ?? ''),
    dob: String(d.dob ?? ''),
    country: String(d.country ?? 'Bangladesh'),
    address: String(d.address ?? ''),
    documentType,
    frontImageData: typeof d.frontImageData === 'string' ? d.frontImageData : '',
    backImageData: typeof d.backImageData === 'string' ? d.backImageData : '',
    frontFileName: typeof d.frontFileName === 'string' ? d.frontFileName : '',
    backFileName: typeof d.backFileName === 'string' ? d.backFileName : '',
    verificationStatus,
    rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : '',
    rejectedSides,
    attemptNumber: Math.max(1, Math.min(50, Math.round(Number(d.attemptNumber ?? 1)))),
    submittedAtMs: Math.max(0, Number(d.submittedAtMs ?? 0)),
    reviewedAtMs,
    reviewedByUid,
    reviewedByEmail,
    updatedAtMs,
    isServerConfirmed,
  };
}

export function subscribeMyIdentityVerification(
  ownerUid: string,
  onData: (record: CloudIdentityVerification | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const cleanUid = sanitizeAuthUid(ownerUid);
  if (!cleanUid) {
    onData(null);
    return () => {};
  }
  const path = `${IDENTITY_VERIFICATIONS_COLLECTION}/${cleanUid}`;
  return onSnapshot(
    doc(db, IDENTITY_VERIFICATIONS_COLLECTION, cleanUid),
    (docSnap) => {
      if (!docSnap.exists()) {
        onData(null);
        return;
      }
      onData(
        mapIdentityVerificationDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>,
          docSnap.metadata.hasPendingWrites
        )
      );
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

export function subscribeAdminIdentityVerifications(
  onData: (records: CloudIdentityVerification[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, IDENTITY_VERIFICATIONS_COLLECTION), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudIdentityVerification[] = [];
      snapshot.forEach((docSnap) => {
        list.push(
          mapIdentityVerificationDoc(
            docSnap.id,
            docSnap.data() as Record<string, unknown>,
            snapshot.metadata.hasPendingWrites
          )
        );
      });
      list.sort((a, b) => (b.submittedAtMs || b.updatedAtMs) - (a.submittedAtMs || a.updatedAtMs));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, IDENTITY_VERIFICATIONS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export function subscribeAdminIdentityVerificationLogs(
  onData: (logs: CloudIdentityVerificationLog[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, IDENTITY_VERIFICATION_LOGS_COLLECTION), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudIdentityVerificationLog[] = [];
      snapshot.forEach((docSnap) => {
        const d = docSnap.data();
        const rawAction = String(d.action ?? 'submitted');
        const action: CloudIdentityVerificationLog['action'] =
          rawAction === 'resubmitted' ||
          rawAction === 'approved' ||
          rawAction === 'rejected'
            ? rawAction
            : 'submitted';
        list.push({
          logId: String(d.logId ?? docSnap.id),
          targetOwnerUid: String(d.targetOwnerUid ?? ''),
          targetAccountUid: String(d.targetAccountUid ?? ''),
          targetEmail: String(d.targetEmail ?? ''),
          action,
          attemptNumber: Math.max(1, Math.min(50, Math.round(Number(d.attemptNumber ?? 1)))),
          actorUid: String(d.actorUid ?? ''),
          actorEmail: String(d.actorEmail ?? ''),
          rejectionReason: typeof d.rejectionReason === 'string' ? d.rejectionReason : '',
          createdAtMs: Math.max(0, Number(d.createdAtMs ?? 0)),
        });
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, IDENTITY_VERIFICATION_LOGS_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

function makeVerificationLogId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'x');
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export async function submitMyIdentityVerification(input: {
  accountUid: string;
  userEmail: string;
  firstName: string;
  lastName: string;
  dob: string;
  country: string;
  address: string;
  documentType: IdentityDocumentType;
  frontImageData: string;
  backImageData: string;
  frontFileName: string;
  backFileName: string;
}): Promise<CloudIdentityVerification> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('AUTH_REQUIRED');
  }

  const ownerUid = user.uid;
  const cleanAccountUid = sanitizeDocId(input.accountUid, '91973015');
  const cleanEmail = (user.email || input.userEmail || 'user@quotex.local')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const cleanFirst = input.firstName.trim().slice(0, 60);
  const cleanLast = input.lastName.trim().slice(0, 60);
  const cleanFull = (`${cleanFirst} ${cleanLast}`.trim() || cleanEmail.split('@')[0] || 'Trader').slice(
    0,
    120
  );
  const cleanDob = input.dob.trim().slice(0, 16);
  const cleanCountry = (input.country.trim().length >= 2 ? input.country.trim() : 'Bangladesh').slice(
    0,
    64
  );
  const cleanAddress = input.address.trim().slice(0, 200);
  const cleanDocType: IdentityDocumentType = VALID_IDENTITY_DOC_TYPES.has(input.documentType)
    ? input.documentType
    : 'national_id';
  const frontImageData = input.frontImageData;
  const backImageData = cleanDocType === 'passport' ? '' : input.backImageData;
  const frontFileName = input.frontFileName.trim().slice(0, 160);
  const backFileName = cleanDocType === 'passport' ? '' : input.backFileName.trim().slice(0, 160);

  if (
    !frontImageData ||
    frontImageData.length > 320000 ||
    !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(frontImageData)
  ) {
    throw new Error('INVALID_FRONT_IMAGE');
  }
  if (
    backImageData &&
    (backImageData.length > 320000 ||
      !/^data:image\/(jpeg|jpg|png|webp);base64,/.test(backImageData))
  ) {
    throw new Error('INVALID_BACK_IMAGE');
  }

  const verRef = doc(db, IDENTITY_VERIFICATIONS_COLLECTION, ownerUid);
  const verPath = `${IDENTITY_VERIFICATIONS_COLLECTION}/${ownerUid}`;
  const existingSnap = await getDoc(verRef);
  let nextAttempt = 1;
  let isResubmission = false;
  if (existingSnap.exists()) {
    const existingData = existingSnap.data();
    const existingStatus = String(existingData?.verificationStatus ?? '');
    if (existingStatus === 'approved') {
      throw new Error('ALREADY_APPROVED');
    }
    if (existingStatus === 'pending') {
      throw new Error('ALREADY_PENDING');
    }
    nextAttempt = Math.min(50, Math.max(1, Math.round(Number(existingData?.attemptNumber ?? 1))) + 1);
    isResubmission = true;
  }

  const nowMs = Date.now();
  const payload = {
    ownerUid,
    accountUid: cleanAccountUid,
    userEmail: cleanEmail,
    fullName: cleanFull,
    firstName: cleanFirst,
    lastName: cleanLast,
    dob: cleanDob,
    country: cleanCountry,
    address: cleanAddress,
    documentType: cleanDocType,
    frontImageData,
    backImageData,
    frontFileName,
    backFileName,
    verificationStatus: 'pending' as IdentityVerificationStatus,
    rejectionReason: '',
    rejectedSides: [] as IdentityRejectedSide[],
    rejectedSidesCount: 0,
    attemptNumber: nextAttempt,
    submittedAtMs: nowMs,
    reviewedAtMs: 0,
    reviewedByUid: '',
    reviewedByEmail: '',
    updatedAt: serverTimestamp(),
  };

  const logId = makeVerificationLogId(isResubmission ? 'ivl_resub' : 'ivl_sub');
  const logRef = doc(db, IDENTITY_VERIFICATION_LOGS_COLLECTION, logId);
  const logPayload = {
    logId,
    targetOwnerUid: ownerUid,
    targetAccountUid: cleanAccountUid,
    targetEmail: cleanEmail,
    action: isResubmission ? 'resubmitted' : 'submitted',
    attemptNumber: nextAttempt,
    actorUid: ownerUid,
    actorEmail: cleanEmail,
    rejectionReason: '',
    createdAtMs: nowMs,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    if (existingSnap.exists()) {
      batch.update(verRef, payload);
    } else {
      batch.set(verRef, payload);
    }
    batch.set(logRef, logPayload);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, verPath);
  }

  return {
    ...payload,
    updatedAtMs: nowMs,
    isServerConfirmed: false,
  };
}

export async function adminReviewIdentityVerification(input: {
  targetOwnerUid: string;
  targetAccountUid: string;
  targetEmail: string;
  attemptNumber: number;
  decision: 'approved' | 'rejected';
  rejectionReason?: string;
  rejectedSides?: IdentityRejectedSide[];
  snapshot?: CloudIdentityVerification;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('AUTH_REQUIRED');
  }
  const actorEmail = normalizeEmailId(user.email || '').slice(0, 160);
  if (!actorEmail) {
    throw new Error('AUTH_REQUIRED');
  }
  const targetOwnerUid = sanitizeAuthUid(input.targetOwnerUid);
  if (!targetOwnerUid) {
    throw new Error('INVALID_OWNER_UID');
  }
  const nowMs = Date.now();
  const isReject = input.decision === 'rejected';
  const cleanReason = isReject
    ? (input.rejectionReason || '').trim().slice(0, 1000) ||
      'The details on your document are not readable. Upload a clearer photo or a different document. Make sure all corners of the document are visible.'
    : '';
  const cleanSides: IdentityRejectedSide[] = isReject
    ? Array.from(
        new Set(
          (input.rejectedSides ?? []).filter((s): s is IdentityRejectedSide =>
            VALID_REJECTED_SIDES.has(s)
          )
        )
      ).slice(0, 3)
    : [];

  const verRef = doc(db, IDENTITY_VERIFICATIONS_COLLECTION, targetOwnerUid);
  const verPath = `${IDENTITY_VERIFICATIONS_COLLECTION}/${targetOwnerUid}`;
  const logId = makeVerificationLogId(isReject ? 'ivl_rej' : 'ivl_app');
  const logRef = doc(db, IDENTITY_VERIFICATION_LOGS_COLLECTION, logId);
  const vaultRef = doc(db, VERIFIED_DOCUMENT_VAULT_COLLECTION, targetOwnerUid);

  try {
    // Only on approval do we archive the confirmed snapshot permanently into Service Access vault.
    let approvalSnapshot: CloudIdentityVerification | null = null;
    if (!isReject) {
      if (input.snapshot && input.snapshot.frontImageData) {
        approvalSnapshot = input.snapshot;
      } else {
        const snap = await getDoc(verRef);
        if (snap.exists()) {
          approvalSnapshot = mapIdentityVerificationDoc(
            snap.id,
            snap.data() as Record<string, unknown>,
            snap.metadata.hasPendingWrites
          );
        }
      }
      if (!approvalSnapshot || !approvalSnapshot.frontImageData) {
        throw new Error('VERIFICATION_SNAPSHOT_MISSING');
      }
    }

    const existingVaultSnap = !isReject ? await getDoc(vaultRef) : null;
    const profileRef = doc(db, USER_PROFILES_COLLECTION, targetOwnerUid);
    const existingProfileSnap = !isReject ? await getDoc(profileRef).catch(() => null) : null;

    const batch = writeBatch(db);
    batch.update(verRef, {
      verificationStatus: input.decision,
      rejectionReason: cleanReason,
      rejectedSides: cleanSides,
      rejectedSidesCount: cleanSides.length,
      reviewedAtMs: nowMs,
      reviewedByUid: user.uid,
      reviewedByEmail: actorEmail,
      updatedAt: serverTimestamp(),
    });
    batch.set(logRef, {
      logId,
      targetOwnerUid,
      targetAccountUid: sanitizeDocId(input.targetAccountUid, '0'),
      targetEmail: (input.targetEmail || 'user@quotex.local').trim().toLowerCase().slice(0, 160),
      action: input.decision,
      attemptNumber: Math.max(1, Math.min(50, Math.round(input.attemptNumber || 1))),
      actorUid: user.uid,
      actorEmail,
      rejectionReason: cleanReason,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    if (!isReject && approvalSnapshot && (!existingVaultSnap || !existingVaultSnap.exists())) {
      batch.set(
        vaultRef,
        buildVerifiedVaultCreatePayload(approvalSnapshot, {
          approvedByUid: user.uid,
          approvedByEmail: actorEmail,
          approvedAtMs: nowMs,
        })
      );
    }

    // Atomically lock verified personal data in userProfiles upon authorized admin approval
    if (!isReject && approvalSnapshot && existingProfileSnap && existingProfileSnap.exists()) {
      batch.update(profileRef, {
        firstName: (approvalSnapshot.firstName || '').trim().slice(0, 60),
        lastName: (approvalSnapshot.lastName || '').trim().slice(0, 60),
        dob: (approvalSnapshot.dob || '').trim().slice(0, 16),
        address: (approvalSnapshot.address || '').trim().slice(0, 200),
        personalInfoLocked: true,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, verPath);
  }
}

function buildVerifiedVaultCreatePayload(
  rec: CloudIdentityVerification,
  meta: { approvedByUid: string; approvedByEmail: string; approvedAtMs: number }
) {
  const cleanDocType: IdentityDocumentType = VALID_IDENTITY_DOC_TYPES.has(rec.documentType)
    ? rec.documentType
    : 'national_id';
  const cleanEmail = (rec.userEmail || 'user@quotex.local').trim().toLowerCase().slice(0, 160);
  const cleanFirst = (rec.firstName || '').trim().slice(0, 60);
  const cleanLast = (rec.lastName || '').trim().slice(0, 60);
  const cleanFull = (
    (rec.fullName || '').trim() ||
    `${cleanFirst} ${cleanLast}`.trim() ||
    cleanEmail.split('@')[0] ||
    'Trader'
  ).slice(0, 120);
  const cleanCountry = (
    (rec.country || '').trim().length >= 2 ? rec.country.trim() : 'Bangladesh'
  ).slice(0, 64);

  return {
    ownerUid: sanitizeAuthUid(rec.ownerUid),
    accountUid: sanitizeDocId(rec.accountUid, '0'),
    userEmail: cleanEmail,
    fullName: cleanFull,
    firstName: cleanFirst,
    lastName: cleanLast,
    dob: (rec.dob || '').trim().slice(0, 16),
    country: cleanCountry,
    address: (rec.address || '').trim().slice(0, 200),
    documentType: cleanDocType,
    frontImageData: rec.frontImageData,
    backImageData: cleanDocType === 'passport' ? '' : rec.backImageData || '',
    frontFileName: (rec.frontFileName || '').trim().slice(0, 160),
    backFileName: cleanDocType === 'passport' ? '' : (rec.backFileName || '').trim().slice(0, 160),
    attemptNumber: Math.max(1, Math.min(50, Math.round(rec.attemptNumber || 1))),
    submittedAtMs: Math.max(0, Number(rec.submittedAtMs || 0)),
    approvedAtMs: Math.max(1, Number(meta.approvedAtMs || Date.now())),
    approvedByUid: sanitizeAuthUid(meta.approvedByUid),
    approvedByEmail: normalizeEmailId(meta.approvedByEmail).slice(0, 160),
    caseStatus: 'archived' as VaultCaseStatus,
    adminNotes: '',
    noteUpdatedAtMs: 0,
    noteUpdatedByEmail: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
}

function mapVerifiedDocumentVaultDoc(
  docId: string,
  d: Record<string, unknown>
): CloudVerifiedDocumentVault {
  const createdAtRaw = d.createdAt as { toMillis?: () => number } | undefined;
  const updatedAtRaw = d.updatedAt as { toMillis?: () => number } | undefined;
  const createdAtMs =
    createdAtRaw && typeof createdAtRaw.toMillis === 'function' ? createdAtRaw.toMillis() : 0;
  const updatedAtMs =
    updatedAtRaw && typeof updatedAtRaw.toMillis === 'function' ? updatedAtRaw.toMillis() : 0;
  const rawDocType = String(d.documentType ?? 'national_id') as IdentityDocumentType;
  const documentType: IdentityDocumentType = VALID_IDENTITY_DOC_TYPES.has(rawDocType)
    ? rawDocType
    : 'national_id';
  const rawCaseStatus = String(d.caseStatus ?? 'archived') as VaultCaseStatus;
  const caseStatus: VaultCaseStatus = VALID_VAULT_CASE_STATUSES.has(rawCaseStatus)
    ? rawCaseStatus
    : 'archived';

  return {
    ownerUid: String(d.ownerUid ?? docId),
    accountUid: String(d.accountUid ?? ''),
    userEmail: String(d.userEmail ?? ''),
    fullName: String(d.fullName ?? ''),
    firstName: String(d.firstName ?? ''),
    lastName: String(d.lastName ?? ''),
    dob: String(d.dob ?? ''),
    country: String(d.country ?? 'Bangladesh'),
    address: String(d.address ?? ''),
    documentType,
    frontImageData: typeof d.frontImageData === 'string' ? d.frontImageData : '',
    backImageData: typeof d.backImageData === 'string' ? d.backImageData : '',
    frontFileName: typeof d.frontFileName === 'string' ? d.frontFileName : '',
    backFileName: typeof d.backFileName === 'string' ? d.backFileName : '',
    attemptNumber: Math.max(1, Math.min(50, Math.round(Number(d.attemptNumber ?? 1)))),
    submittedAtMs: Math.max(0, Number(d.submittedAtMs ?? 0)),
    approvedAtMs: Math.max(0, Number(d.approvedAtMs ?? 0)),
    approvedByUid: typeof d.approvedByUid === 'string' ? d.approvedByUid : '',
    approvedByEmail: typeof d.approvedByEmail === 'string' ? d.approvedByEmail : '',
    caseStatus,
    adminNotes: typeof d.adminNotes === 'string' ? d.adminNotes : '',
    noteUpdatedAtMs: Math.max(0, Number(d.noteUpdatedAtMs ?? 0)),
    noteUpdatedByEmail: typeof d.noteUpdatedByEmail === 'string' ? d.noteUpdatedByEmail : '',
    createdAtMs,
    updatedAtMs,
  };
}

export function subscribeAdminVerifiedDocumentVault(
  onData: (records: CloudVerifiedDocumentVault[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, VERIFIED_DOCUMENT_VAULT_COLLECTION), limit(150));
  return onSnapshot(
    q,
    (snapshot) => {
      const list: CloudVerifiedDocumentVault[] = [];
      snapshot.forEach((docSnap) => {
        list.push(
          mapVerifiedDocumentVaultDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
        );
      });
      list.sort((a, b) => (b.approvedAtMs || b.createdAtMs) - (a.approvedAtMs || a.createdAtMs));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, VERIFIED_DOCUMENT_VAULT_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function adminUpdateVerifiedVaultNote(input: {
  targetOwnerUid: string;
  caseStatus: VaultCaseStatus;
  adminNotes: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('AUTH_REQUIRED');
  }
  const actorEmail = normalizeEmailId(user.email || '').slice(0, 160);
  if (!actorEmail) {
    throw new Error('AUTH_REQUIRED');
  }
  const targetOwnerUid = sanitizeAuthUid(input.targetOwnerUid);
  if (!targetOwnerUid) {
    throw new Error('INVALID_OWNER_UID');
  }
  const cleanCaseStatus: VaultCaseStatus = VALID_VAULT_CASE_STATUSES.has(input.caseStatus)
    ? input.caseStatus
    : 'archived';
  const cleanNotes = (input.adminNotes || '').trim().slice(0, 1500);
  const path = `${VERIFIED_DOCUMENT_VAULT_COLLECTION}/${targetOwnerUid}`;

  try {
    await updateDoc(doc(db, VERIFIED_DOCUMENT_VAULT_COLLECTION, targetOwnerUid), {
      caseStatus: cleanCaseStatus,
      adminNotes: cleanNotes,
      noteUpdatedAtMs: Date.now(),
      noteUpdatedByEmail: actorEmail,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminArchiveExistingApprovedToVault(
  rec: CloudIdentityVerification
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error('AUTH_REQUIRED');
  }
  if (rec.verificationStatus !== 'approved') {
    throw new Error('ONLY_APPROVED_CAN_ARCHIVE');
  }
  const actorEmail = normalizeEmailId(user.email || '').slice(0, 160);
  if (!actorEmail) {
    throw new Error('AUTH_REQUIRED');
  }
  const targetOwnerUid = sanitizeAuthUid(rec.ownerUid);
  if (!targetOwnerUid) {
    throw new Error('INVALID_OWNER_UID');
  }
  const vaultRef = doc(db, VERIFIED_DOCUMENT_VAULT_COLLECTION, targetOwnerUid);
  const path = `${VERIFIED_DOCUMENT_VAULT_COLLECTION}/${targetOwnerUid}`;

  try {
    const existing = await getDoc(vaultRef);
    if (existing.exists()) return;
    await setDoc(
      vaultRef,
      buildVerifiedVaultCreatePayload(rec, {
        approvedByUid: user.uid,
        approvedByEmail: actorEmail,
        approvedAtMs: rec.reviewedAtMs > 0 ? rec.reviewedAtMs : Date.now(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/* ============================================================================
   GLOBAL PAYMENT POLICY & SERVER SETTINGS (SUPER ADMIN CONTROL)
   ============================================================================ */

const PAYMENT_POLICIES_COLLECTION = 'paymentPolicies';
const GLOBAL_PAYMENT_POLICY_ID = 'global';
const MAX_QR_RULES = 100;
const MAX_QR_RULES_JSON_LENGTH = 25000;

export interface PaymentQrRule {
  id: string;
  label: string;
  amount: number;
  qrUrl: string;
  enabled: boolean;
}

export interface CloudPaymentPolicy {
  policyId: string;
  binancePayId: string;
  binanceDefaultQrUrl: string;
  qrRules: PaymentQrRule[];
  autoVerifyEnabled: boolean;
  pollIntervalSec: number;
  orderExpiryMinutes: number;
  minDepositAmount: number;
  maxDepositAmount: number;
  minWithdrawalAmount: number;
  maxWithdrawalAmount: number;
  withdrawalFeePercent: number;
  depositsEnabled: boolean;
  withdrawalsEnabled: boolean;
  binancePayEnabled: boolean;
  maintenanceMode: boolean;
  paymentNotice: string;
  updatedByEmail: string;
  updatedAtMs: number;
}

export const DEFAULT_BINANCE_QR_RULES: PaymentQrRule[] = [
  10, 15, 20, 25, 30, 35, 40, 45, 50, 55,
  60, 65, 70, 75, 80, 85, 90, 95, 100, 105,
  110, 115, 120, 125, 130, 135, 140, 145, 150, 155,
  160, 165, 170, 175, 180, 185, 190, 195, 200, 205,
  210, 215, 220, 225, 230, 235, 240, 245, 250, 255,
  260, 265, 270, 275, 280, 285, 290, 295, 300,
  310, 320, 330, 340, 350, 360, 370, 380, 390, 400,
  410, 420, 430, 440, 450, 460, 470, 480, 490, 500,
  550, 600, 650, 700, 750, 800, 850, 900, 950, 1000,
].map((amount) => ({
  id: `builtin_qr_${amount}_usdt`,
  label: `${amount} USDT Binance QR`,
  amount,
  qrUrl: `/assets/binance-qr/qr_${amount}_usdt.png`,
  enabled: true,
}));

export const DEFAULT_PAYMENT_POLICY: CloudPaymentPolicy = {
  policyId: GLOBAL_PAYMENT_POLICY_ID,
  binancePayId: '',
  binanceDefaultQrUrl: '',
  qrRules: DEFAULT_BINANCE_QR_RULES,
  autoVerifyEnabled: true,
  pollIntervalSec: 6,
  orderExpiryMinutes: 180,
  minDepositAmount: 10,
  maxDepositAmount: 50000,
  minWithdrawalAmount: 10,
  maxWithdrawalAmount: 100000,
  withdrawalFeePercent: 10,
  depositsEnabled: true,
  withdrawalsEnabled: true,
  binancePayEnabled: true,
  maintenanceMode: false,
  paymentNotice: '',
  updatedByEmail: '',
  updatedAtMs: 0,
};

export function sanitizePublicPaymentQrUrl(raw: unknown): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || trimmed.length > 500) return '';
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 500);
    }
  } catch {
    // Ignore invalid URL
  }
  return '';
}

function sanitizePaymentQrRules(rules: unknown[]): PaymentQrRule[] {
  const cleaned: PaymentQrRule[] = [];
  for (let i = 0; i < Math.min(MAX_QR_RULES, rules.length); i += 1) {
    const item = rules[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const rawId = typeof item.id === 'string' ? item.id.replace(/[^a-zA-Z0-9_-]/g, '') : '';
    const id = (rawId || `qr_${i + 1}`).slice(0, 48);
    const label = (typeof item.label === 'string' ? item.label.trim() : '').slice(0, 60);
    const amount = Number(item.amount);
    const qrUrl = sanitizePublicPaymentQrUrl(item.qrUrl);
    if (!Number.isFinite(amount) || amount < 1 || amount > 1_000_000 || !qrUrl) continue;
    cleaned.push({
      id,
      label: label || `$${amount}`,
      amount: Number(amount.toFixed(2)),
      qrUrl,
      enabled: item.enabled !== false,
    });
  }
  cleaned.sort((a, b) => a.amount - b.amount);
  return cleaned;
}

export function parsePaymentQrRulesJson(raw: unknown): PaymentQrRule[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sanitizePaymentQrRules(parsed);
  } catch {
    return [];
  }
}

function mapDocToPaymentPolicy(d: Record<string, unknown>): CloudPaymentPolicy {
  const clampNum = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  };
  const minDepositAmount = clampNum(d.minDepositAmount, 10, 1, 100000);
  const maxDepositAmount = clampNum(d.maxDepositAmount, 50000, minDepositAmount, 1000000);
  const minWithdrawalAmount = clampNum(d.minWithdrawalAmount, 10, 1, 100000);
  const maxWithdrawalAmount = clampNum(d.maxWithdrawalAmount, 100000, minWithdrawalAmount, 1000000);

  return {
    policyId: GLOBAL_PAYMENT_POLICY_ID,
    binancePayId: typeof d.binancePayId === 'string' ? d.binancePayId.trim().slice(0, 64) : '',
    binanceDefaultQrUrl: sanitizePublicPaymentQrUrl(d.binanceDefaultQrUrl),
    qrRules: parsePaymentQrRulesJson(d.binanceQrRulesJson),
    autoVerifyEnabled: d.autoVerifyEnabled !== false,
    pollIntervalSec: Math.round(clampNum(d.pollIntervalSec, 6, 4, 60)),
    orderExpiryMinutes: Math.round(clampNum(d.orderExpiryMinutes, 180, 15, 360)),
    minDepositAmount,
    maxDepositAmount,
    minWithdrawalAmount,
    maxWithdrawalAmount,
    withdrawalFeePercent: Number(clampNum(d.withdrawalFeePercent, 10, 0, 50).toFixed(2)),
    depositsEnabled: d.depositsEnabled !== false,
    withdrawalsEnabled: d.withdrawalsEnabled !== false,
    binancePayEnabled: d.binancePayEnabled !== false,
    maintenanceMode: Boolean(d.maintenanceMode),
    paymentNotice: typeof d.paymentNotice === 'string' ? d.paymentNotice.trim().slice(0, 400) : '',
    updatedByEmail: typeof d.updatedByEmail === 'string' ? d.updatedByEmail.trim().toLowerCase() : '',
    updatedAtMs: Math.max(0, Number(d.updatedAtMs ?? 0) || 0),
  };
}

export function subscribePaymentPolicy(
  onData: (policy: CloudPaymentPolicy) => void,
  onError?: (err: unknown) => void
): () => void {
  const ref = doc(db, PAYMENT_POLICIES_COLLECTION, GLOBAL_PAYMENT_POLICY_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_PAYMENT_POLICY);
        return;
      }
      onData(mapDocToPaymentPolicy(snap.data() as Record<string, unknown>));
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        onData(DEFAULT_PAYMENT_POLICY);
        if (onError) onError(error);
        return;
      }
      try {
        handleFirestoreError(
          error,
          OperationType.GET,
          `${PAYMENT_POLICIES_COLLECTION}/${GLOBAL_PAYMENT_POLICY_ID}`
        );
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function savePaymentPolicy(
  input: Omit<CloudPaymentPolicy, 'policyId' | 'updatedByEmail' | 'updatedAtMs'>
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const actorEmail = normalizeEmailId(user.email || '');
  if (!isValidAdminEmailFormat(actorEmail)) throw new Error('AUTH_REQUIRED');

  const minDepositAmount = Math.max(1, Math.min(100000, Number(input.minDepositAmount) || 10));
  const maxDepositAmount = Math.max(
    minDepositAmount,
    Math.min(1000000, Number(input.maxDepositAmount) || 50000)
  );
  const minWithdrawalAmount = Math.max(
    1,
    Math.min(100000, Number(input.minWithdrawalAmount) || 10)
  );
  const maxWithdrawalAmount = Math.max(
    minWithdrawalAmount,
    Math.min(1000000, Number(input.maxWithdrawalAmount) || 100000)
  );
  const safeRules = sanitizePaymentQrRules(Array.isArray(input.qrRules) ? input.qrRules : []);
  let qrRulesJson = JSON.stringify(safeRules);
  while (qrRulesJson.length > MAX_QR_RULES_JSON_LENGTH && safeRules.length > 0) {
    safeRules.pop();
    qrRulesJson = JSON.stringify(safeRules);
  }

  const payload = {
    policyId: GLOBAL_PAYMENT_POLICY_ID,
    binancePayId: (input.binancePayId || '').trim().slice(0, 64),
    binanceDefaultQrUrl: sanitizePublicPaymentQrUrl(input.binanceDefaultQrUrl),
    binanceQrRulesJson: qrRulesJson,
    autoVerifyEnabled: Boolean(input.autoVerifyEnabled),
    pollIntervalSec: Math.round(Math.max(4, Math.min(60, Number(input.pollIntervalSec) || 6))),
    orderExpiryMinutes: Math.round(
      Math.max(15, Math.min(360, Number(input.orderExpiryMinutes) || 180))
    ),
    minDepositAmount,
    maxDepositAmount,
    minWithdrawalAmount,
    maxWithdrawalAmount,
    withdrawalFeePercent: Number(
      Math.max(0, Math.min(50, Number(input.withdrawalFeePercent))).toFixed(2)
    ),
    depositsEnabled: Boolean(input.depositsEnabled),
    withdrawalsEnabled: Boolean(input.withdrawalsEnabled),
    binancePayEnabled: Boolean(input.binancePayEnabled),
    maintenanceMode: Boolean(input.maintenanceMode),
    paymentNotice: (input.paymentNotice || '').trim().slice(0, 400),
    updatedByEmail: actorEmail,
    updatedAtMs: Date.now(),
    updatedAt: serverTimestamp(),
  };

  const path = `${PAYMENT_POLICIES_COLLECTION}/${GLOBAL_PAYMENT_POLICY_ID}`;
  try {
    await setDoc(doc(db, PAYMENT_POLICIES_COLLECTION, GLOBAL_PAYMENT_POLICY_ID), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/* ============================================================================
   CRYPTO PAYMENT SYSTEM (DEPOSIT ADDRESSES & QR CODES — SUPER ADMIN CONTROL)
   ============================================================================ */

const CRYPTO_WALLETS_SUBCOLLECTION = 'cryptoWallets';
const MAX_CRYPTO_QR_DATA_LEN = 180000;

export interface CryptoWalletRecord {
  walletId: string;
  asset: string;
  network: string;
  networkLabel: string;
  address: string;
  qrImage: string;
  contractEnding: string;
  minDepositText: string;
  note: string;
  enabled: boolean;
  sortOrder: number;
  updatedAtMs: number;
}

export const DEFAULT_CRYPTO_WALLETS: CryptoWalletRecord[] = [
  {
    walletId: 'usdt_bsc_bep20',
    asset: 'USDT',
    network: 'BSC',
    networkLabel: 'BNB Smart Chain (BEP20)',
    address: '0x2e6861df5ff8c1f87a8df62e9fb7a2bda48daedd',
    qrImage: '/assets/crypto-qr/usdt_bep20.png',
    contractEnding: '97955',
    minDepositText: 'More than 0.01 USDT',
    note: '',
    enabled: true,
    sortOrder: 10,
    updatedAtMs: 0,
  },
  {
    walletId: 'usdt_trx_trc20',
    asset: 'USDT',
    network: 'TRX',
    networkLabel: 'Tron (TRC20)',
    address: 'TGNiHN8u7av53nrbNL29rXJu5jrpG1cAbA',
    qrImage: '/assets/crypto-qr/usdt_trc20.png',
    contractEnding: 'jLj6t',
    minDepositText: 'More than 0.01 USDT',
    note: '',
    enabled: true,
    sortOrder: 20,
    updatedAtMs: 0,
  },
  {
    walletId: 'usdt_eth_erc20',
    asset: 'USDT',
    network: 'ETH',
    networkLabel: 'Ethereum (ERC20)',
    address: '0x2e6861df5ff8c1f87a8df62e9fb7a2bda48daedd',
    qrImage: '/assets/crypto-qr/usdt_erc20.png',
    contractEnding: '31ec7',
    minDepositText: 'More than 0.001 USDT',
    note: '',
    enabled: true,
    sortOrder: 30,
    updatedAtMs: 0,
  },
  {
    walletId: 'btc_bitcoin',
    asset: 'BTC',
    network: 'BTC',
    networkLabel: 'Bitcoin',
    address: '16JuNVkQPpnTxSatNJeYkptYDqyngVBgr',
    qrImage: '/assets/crypto-qr/btc_bitcoin.png',
    contractEnding: '',
    minDepositText: 'More than 0.000005 BTC',
    note: 'Binance supports deposits from all BTC addresses (starting with "1", "3", "bc1p" and "bc1q")',
    enabled: true,
    sortOrder: 40,
    updatedAtMs: 0,
  },
];

export function sanitizeCryptoQrImage(raw: unknown): string {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (!trimmed || trimmed.length > MAX_CRYPTO_QR_DATA_LEN) return '';
  if (trimmed.startsWith('/assets/') && !trimmed.includes('..') && trimmed.length <= 500) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.toString().length <= 500) {
      return parsed.toString();
    }
  } catch {
    // Invalid URL
  }
  return '';
}

export async function compressCryptoQrFile(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please select a valid PNG, JPG, or WebP QR image.');
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read QR image file.'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Could not decode QR image.'));
    el.src = dataUrl;
  });

  const maxSide = 420;
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height, 1));
  const w = Math.max(120, Math.round(img.width * scale));
  const h = Math.max(120, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Image processing unavailable.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  // Try crisp PNG first if small enough, otherwise WebP/JPEG compression
  const pngOut = canvas.toDataURL('image/png');
  if (pngOut.length <= MAX_CRYPTO_QR_DATA_LEN) return pngOut;

  for (const quality of [0.92, 0.85, 0.78, 0.68, 0.56]) {
    const webpOut = canvas.toDataURL('image/webp', quality);
    if (webpOut.startsWith('data:image/webp;base64,') && webpOut.length <= MAX_CRYPTO_QR_DATA_LEN) {
      return webpOut;
    }
    const jpgOut = canvas.toDataURL('image/jpeg', quality);
    if (jpgOut.length <= MAX_CRYPTO_QR_DATA_LEN) {
      return jpgOut;
    }
  }
  throw new Error('QR image is too large. Please upload a smaller cropped QR image.');
}

function mapDocToCryptoWallet(id: string, d: Record<string, unknown>): CryptoWalletRecord {
  return {
    walletId: (typeof d.walletId === 'string' && d.walletId.trim() ? d.walletId : id)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64),
    asset: (typeof d.asset === 'string' ? d.asset.trim() : '').slice(0, 20),
    network: (typeof d.network === 'string' ? d.network.trim() : '').slice(0, 30),
    networkLabel: (typeof d.networkLabel === 'string' ? d.networkLabel.trim() : '').slice(0, 60),
    address: (typeof d.address === 'string' ? d.address.trim() : '').slice(0, 160),
    qrImage: sanitizeCryptoQrImage(d.qrImage),
    contractEnding: (typeof d.contractEnding === 'string' ? d.contractEnding.trim() : '').slice(0, 20),
    minDepositText: (typeof d.minDepositText === 'string' ? d.minDepositText.trim() : '').slice(0, 60),
    note: (typeof d.note === 'string' ? d.note.trim() : '').slice(0, 240),
    enabled: d.enabled !== false,
    sortOrder: Math.max(0, Math.min(1000, Number(d.sortOrder ?? 100) || 0)),
    updatedAtMs: Math.max(0, Number(d.updatedAtMs ?? 0) || 0),
  };
}

export function subscribeCryptoWallets(
  onData: (wallets: CryptoWalletRecord[], isFromCloud: boolean) => void,
  onError?: (err: unknown) => void
): () => void {
  const colRef = collection(
    db,
    PAYMENT_POLICIES_COLLECTION,
    GLOBAL_PAYMENT_POLICY_ID,
    CRYPTO_WALLETS_SUBCOLLECTION
  );
  const q = query(colRef, limit(50));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onData(DEFAULT_CRYPTO_WALLETS, false);
        return;
      }
      const list = snap.docs
        .map((docSnap) => mapDocToCryptoWallet(docSnap.id, docSnap.data() as Record<string, unknown>))
        .filter((w) => w.walletId && w.asset && w.network && w.address)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.asset.localeCompare(b.asset));
      onData(list.length > 0 ? list : DEFAULT_CRYPTO_WALLETS, list.length > 0);
    },
    (error) => {
      if (isPermissionDeniedError(error)) {
        onData(DEFAULT_CRYPTO_WALLETS, false);
        if (onError) onError(error);
        return;
      }
      try {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `${PAYMENT_POLICIES_COLLECTION}/${GLOBAL_PAYMENT_POLICY_ID}/${CRYPTO_WALLETS_SUBCOLLECTION}`
        );
      } catch (wrapped) {
        onData(DEFAULT_CRYPTO_WALLETS, false);
        if (onError) onError(wrapped);
      }
    }
  );
}

export async function saveCryptoWallet(
  input: Omit<CryptoWalletRecord, 'updatedAtMs'>
): Promise<CryptoWalletRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const safeId = input.walletId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeId) throw new Error('INVALID_WALLET_ID');
  const asset = input.asset.trim().toUpperCase().slice(0, 20);
  const network = input.network.trim().toUpperCase().slice(0, 30);
  const networkLabel = (input.networkLabel.trim() || network).slice(0, 60);
  const address = input.address.trim().slice(0, 160);
  const qrImage = sanitizeCryptoQrImage(input.qrImage);
  if (!asset || !network || !address) {
    throw new Error('Asset, Network, and Deposit Address are required.');
  }
  if (input.qrImage.trim() && !qrImage) {
    throw new Error('QR image must be a valid https:// URL, /assets/ path, or uploaded image.');
  }

  const nowMs = Date.now();
  const payload = {
    walletId: safeId,
    asset,
    network,
    networkLabel,
    address,
    qrImage,
    contractEnding: input.contractEnding.trim().slice(0, 20),
    minDepositText: input.minDepositText.trim().slice(0, 60),
    note: input.note.trim().slice(0, 240),
    enabled: Boolean(input.enabled),
    sortOrder: Math.max(0, Math.min(1000, Math.round(Number(input.sortOrder) || 100))),
    updatedAtMs: nowMs,
    updatedAt: serverTimestamp(),
  };

  const path = `${PAYMENT_POLICIES_COLLECTION}/${GLOBAL_PAYMENT_POLICY_ID}/${CRYPTO_WALLETS_SUBCOLLECTION}/${safeId}`;
  try {
    await setDoc(
      doc(
        db,
        PAYMENT_POLICIES_COLLECTION,
        GLOBAL_PAYMENT_POLICY_ID,
        CRYPTO_WALLETS_SUBCOLLECTION,
        safeId
      ),
      payload
    );
    return { ...payload, updatedAtMs: nowMs };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
    throw error;
  }
}

export async function deleteCryptoWallet(walletId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const safeId = walletId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  if (!safeId) throw new Error('INVALID_WALLET_ID');

  const path = `${PAYMENT_POLICIES_COLLECTION}/${GLOBAL_PAYMENT_POLICY_ID}/${CRYPTO_WALLETS_SUBCOLLECTION}/${safeId}`;
  try {
    await deleteDoc(
      doc(
        db,
        PAYMENT_POLICIES_COLLECTION,
        GLOBAL_PAYMENT_POLICY_ID,
        CRYPTO_WALLETS_SUBCOLLECTION,
        safeId
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
    throw error;
  }
}

export async function seedDefaultCryptoWallets(): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  if (!isVerifiedSuperAdmin(user)) throw new Error('SUPER_ADMIN_ONLY');

  const batch = writeBatch(db);
  const nowMs = Date.now();
  for (const w of DEFAULT_CRYPTO_WALLETS) {
    const ref = doc(
      db,
      PAYMENT_POLICIES_COLLECTION,
      GLOBAL_PAYMENT_POLICY_ID,
      CRYPTO_WALLETS_SUBCOLLECTION,
      w.walletId
    );
    batch.set(ref, {
      ...w,
      updatedAtMs: nowMs,
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

/* ============================================================================
   E-PAY (BKASH / NAGAD) REAL-TIME LIVE SUPPORT CHAT
   ============================================================================ */

export interface SupportChatRecord {
  chatId: string;
  ownerUid: string;
  accountUid: string;
  userEmail: string;
  userName: string;
  channel: 'epay';
  methodId: string;
  methodName: string;
  orderId: string;
  amount: number;
  currency: string;
  status: 'open' | 'closed';
  lastMessageText: string;
  lastMessageSenderRole: '' | 'user' | 'admin';
  lastMessageAtMs: number;
  unreadByAdmin: number;
  unreadByUser: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SupportMessageRecord {
  messageId: string;
  chatId: string;
  senderUid: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  senderEmail: string;
  text: string;
  orderId: string;
  methodName: string;
  amount: number;
  currency: string;
  createdAtMs: number;
  createdAt?: unknown;
}

const SUPPORT_CHATS_COLLECTION = 'supportChats';
const SUPPORT_MESSAGES_SUBCOLLECTION = 'messages';

function sanitizeIdForSupport(raw: string | undefined, fallback: string, maxLen: number): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeCurrencyForSupport(raw: string | undefined): string {
  const cleaned = (raw || 'USD').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  return cleaned.length >= 2 ? cleaned : 'USD';
}

function parseSupportChatDoc(id: string, data: Record<string, unknown>): SupportChatRecord {
  return {
    chatId: typeof data.chatId === 'string' ? data.chatId : id,
    ownerUid: typeof data.ownerUid === 'string' ? data.ownerUid : id,
    accountUid: typeof data.accountUid === 'string' ? data.accountUid : '00000000',
    userEmail: typeof data.userEmail === 'string' ? data.userEmail : '',
    userName: typeof data.userName === 'string' ? data.userName : 'Trader',
    channel: 'epay',
    methodId: typeof data.methodId === 'string' ? data.methodId : 'epay-bkash',
    methodName: typeof data.methodName === 'string' ? data.methodName : 'Bkash (P2C)',
    orderId: typeof data.orderId === 'string' ? data.orderId : '',
    amount: Number.isFinite(Number(data.amount)) ? Number(data.amount) : 0,
    currency: typeof data.currency === 'string' ? data.currency : 'USD',
    status: data.status === 'closed' ? 'closed' : 'open',
    lastMessageText: typeof data.lastMessageText === 'string' ? data.lastMessageText : '',
    lastMessageSenderRole:
      data.lastMessageSenderRole === 'user' || data.lastMessageSenderRole === 'admin'
        ? data.lastMessageSenderRole
        : '',
    lastMessageAtMs: Number.isFinite(Number(data.lastMessageAtMs))
      ? Number(data.lastMessageAtMs)
      : 0,
    unreadByAdmin: Number.isFinite(Number(data.unreadByAdmin))
      ? Math.max(0, Math.round(Number(data.unreadByAdmin)))
      : 0,
    unreadByUser: Number.isFinite(Number(data.unreadByUser))
      ? Math.max(0, Math.round(Number(data.unreadByUser)))
      : 0,
  };
}

function parseSupportMessageDoc(id: string, data: Record<string, unknown>): SupportMessageRecord {
  return {
    messageId: typeof data.messageId === 'string' ? data.messageId : id,
    chatId: typeof data.chatId === 'string' ? data.chatId : '',
    senderUid: typeof data.senderUid === 'string' ? data.senderUid : '',
    senderRole: data.senderRole === 'admin' ? 'admin' : 'user',
    senderName: typeof data.senderName === 'string' ? data.senderName : 'Trader',
    senderEmail: typeof data.senderEmail === 'string' ? data.senderEmail : '',
    text: typeof data.text === 'string' ? data.text : '',
    orderId: typeof data.orderId === 'string' ? data.orderId : '',
    methodName: typeof data.methodName === 'string' ? data.methodName : '',
    amount: Number.isFinite(Number(data.amount)) ? Number(data.amount) : 0,
    currency: typeof data.currency === 'string' ? data.currency : '',
    createdAtMs: Number.isFinite(Number(data.createdAtMs)) ? Number(data.createdAtMs) : 0,
  };
}

export function subscribeMySupportChat(
  ownerUid: string,
  onData: (chat: SupportChatRecord | null) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeIdForSupport(ownerUid, '', 128);
  if (!safeUid) {
    onData(null);
    return () => {};
  }
  const ref = doc(db, SUPPORT_CHATS_COLLECTION, safeUid);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(parseSupportChatDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      console.error('subscribeMySupportChat error:', err);
      onError?.(err);
    }
  );
}

export function subscribeAllSupportChats(
  onData: (chats: SupportChatRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, SUPPORT_CHATS_COLLECTION),
    orderBy('lastMessageAtMs', 'desc'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportChatRecord[] = [];
      snap.forEach((docSnap) => {
        list.push(parseSupportChatDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      onData(list);
    },
    (err) => {
      console.error('subscribeAllSupportChats error:', err);
      onError?.(err);
    }
  );
}

export function subscribeSupportMessages(
  chatId: string,
  onData: (messages: SupportMessageRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeChatId = sanitizeIdForSupport(chatId, '', 128);
  if (!safeChatId) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, SUPPORT_CHATS_COLLECTION, safeChatId, SUPPORT_MESSAGES_SUBCOLLECTION),
    orderBy('createdAtMs', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: SupportMessageRecord[] = [];
      snap.forEach((docSnap) => {
        list.push(parseSupportMessageDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      onData(list);
    },
    (err) => {
      console.error('subscribeSupportMessages error:', err);
      onError?.(err);
    }
  );
}

export async function sendUserSupportMessage(params: {
  text: string;
  accountUid?: string;
  userName?: string;
  methodId: string;
  methodName: string;
  orderId?: string;
  amount?: number;
  currency?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');

  const trimmedText = params.text.trim().slice(0, 2000);
  if (!trimmedText) return;

  const ownerUid = sanitizeIdForSupport(user.uid, '', 128);
  if (!ownerUid) throw new Error('AUTH_REQUIRED');
  const actorEmail = normalizeEmailId(user.email || '');
  if (!actorEmail || actorEmail.length < 3) throw new Error('AUTH_REQUIRED');

  const nowMs = Date.now();
  const safeAccountUid = sanitizeIdForSupport(params.accountUid, '00000000', 32);
  const safeMethodId = sanitizeIdForSupport(params.methodId, 'epay-bkash', 64);
  const safeMethodName = (params.methodName || 'Bkash (P2C)').trim().slice(0, 48);
  const safeOrderId = (params.orderId || '').trim().slice(0, 32);
  const safeAmount = Math.max(0, Math.min(1000000, Number(params.amount) || 0));
  const safeCurrency = sanitizeCurrencyForSupport(params.currency);
  const safeUserName = (
    params.userName ||
    user.displayName ||
    actorEmail.split('@')[0] ||
    'Trader'
  )
    .trim()
    .slice(0, 80);
  const messageId = `msg_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

  const chatRef = doc(db, SUPPORT_CHATS_COLLECTION, ownerUid);
  const msgRef = doc(
    db,
    SUPPORT_CHATS_COLLECTION,
    ownerUid,
    SUPPORT_MESSAGES_SUBCOLLECTION,
    messageId
  );

  try {
    const existingSnap = await getDoc(chatRef);
    const batch = writeBatch(db);

    if (!existingSnap.exists()) {
      batch.set(chatRef, {
        chatId: ownerUid,
        ownerUid,
        accountUid: safeAccountUid,
        userEmail: actorEmail.slice(0, 160),
        userName: safeUserName,
        channel: 'epay',
        methodId: safeMethodId,
        methodName: safeMethodName,
        orderId: safeOrderId,
        amount: safeAmount,
        currency: safeCurrency,
        status: 'open',
        lastMessageText: trimmedText.slice(0, 500),
        lastMessageSenderRole: 'user',
        lastMessageAtMs: nowMs,
        unreadByAdmin: 1,
        unreadByUser: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existingData = existingSnap.data() as Record<string, unknown>;
      const prevUnread = Number.isFinite(Number(existingData.unreadByAdmin))
        ? Math.max(0, Math.round(Number(existingData.unreadByAdmin)))
        : 0;
      batch.update(chatRef, {
        accountUid: safeAccountUid,
        userEmail: actorEmail.slice(0, 160),
        userName: safeUserName,
        methodId: safeMethodId,
        methodName: safeMethodName,
        orderId: safeOrderId,
        amount: safeAmount,
        currency: safeCurrency,
        status: 'open',
        lastMessageText: trimmedText.slice(0, 500),
        lastMessageSenderRole: 'user',
        lastMessageAtMs: nowMs,
        unreadByAdmin: Math.min(999, prevUnread + 1),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(msgRef, {
      messageId,
      chatId: ownerUid,
      senderUid: ownerUid,
      senderRole: 'user',
      senderName: safeUserName,
      senderEmail: actorEmail.slice(0, 160),
      text: trimmedText,
      orderId: safeOrderId,
      methodName: safeMethodName,
      amount: safeAmount,
      currency: safeCurrency,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SUPPORT_CHATS_COLLECTION}/${ownerUid}`);
  }
}

export async function sendAdminSupportReply(params: {
  chatId: string;
  text: string;
  orderId?: string;
  methodName?: string;
  amount?: number;
  currency?: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');

  const safeChatId = sanitizeIdForSupport(params.chatId, '', 128);
  const trimmedText = params.text.trim().slice(0, 2000);
  if (!safeChatId || !trimmedText) return;

  const actorEmail = normalizeEmailId(user.email || '');
  if (!actorEmail || actorEmail.length < 3) throw new Error('AUTH_REQUIRED');

  const nowMs = Date.now();
  const messageId = `adm_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const chatRef = doc(db, SUPPORT_CHATS_COLLECTION, safeChatId);
  const msgRef = doc(
    db,
    SUPPORT_CHATS_COLLECTION,
    safeChatId,
    SUPPORT_MESSAGES_SUBCOLLECTION,
    messageId
  );

  try {
    const existingSnap = await getDoc(chatRef);
    if (!existingSnap.exists()) throw new Error('CHAT_NOT_FOUND');
    const existingData = existingSnap.data() as Record<string, unknown>;
    const prevUnreadUser = Number.isFinite(Number(existingData.unreadByUser))
      ? Math.max(0, Math.round(Number(existingData.unreadByUser)))
      : 0;

    const batch = writeBatch(db);
    batch.update(chatRef, {
      status: 'open',
      lastMessageText: trimmedText.slice(0, 500),
      lastMessageSenderRole: 'admin',
      lastMessageAtMs: nowMs,
      unreadByAdmin: 0,
      unreadByUser: Math.min(999, prevUnreadUser + 1),
      updatedAt: serverTimestamp(),
    });
    batch.set(msgRef, {
      messageId,
      chatId: safeChatId,
      senderUid: user.uid,
      senderRole: 'admin',
      senderName: 'Support Team',
      senderEmail: actorEmail.slice(0, 160),
      text: trimmedText,
      orderId: (params.orderId || '').trim().slice(0, 32),
      methodName: (params.methodName || '').trim().slice(0, 48),
      amount: Math.max(0, Math.min(1000000, Number(params.amount) || 0)),
      currency: (params.currency || '').trim().slice(0, 8),
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SUPPORT_CHATS_COLLECTION}/${safeChatId}`);
  }
}

export async function markSupportChatReadByUser(ownerUid: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeUid = sanitizeIdForSupport(ownerUid, '', 128);
  if (!safeUid || safeUid !== user.uid) return;
  try {
    await updateDoc(doc(db, SUPPORT_CHATS_COLLECTION, safeUid), {
      unreadByUser: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore if thread does not exist yet
  }
}

export async function markSupportChatReadByAdmin(chatId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeChatId = sanitizeIdForSupport(chatId, '', 128);
  if (!safeChatId) return;
  try {
    await updateDoc(doc(db, SUPPORT_CHATS_COLLECTION, safeChatId), {
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient read-ack error
  }
}

export async function setSupportChatStatus(
  chatId: string,
  status: 'open' | 'closed'
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  const safeChatId = sanitizeIdForSupport(chatId, '', 128);
  if (!safeChatId) return;
  const path = `${SUPPORT_CHATS_COLLECTION}/${safeChatId}`;
  try {
    await updateDoc(doc(db, SUPPORT_CHATS_COLLECTION, safeChatId), {
      status,
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export type SupportTicketSubjectType = 'verification' | 'deposit_withdrawal' | 'other';
export type SupportTicketStatus = 'open' | 'answered' | 'closed';

export interface SupportTicketRecord {
  ticketId: string;
  ownerUid: string;
  accountUid: string;
  userEmail: string;
  userName: string;
  subjectType: SupportTicketSubjectType;
  subjectLabel: string;
  subIssue: string;
  transactionId: string;
  transactionSummary: string;
  status: SupportTicketStatus;
  lastMessageText: string;
  lastMessageSenderRole: 'user' | 'admin';
  lastMessageAtMs: number;
  unreadByAdmin: number;
  unreadByUser: number;
  createdAtMs: number;
}

export interface SupportTicketMessageRecord {
  messageId: string;
  ticketId: string;
  senderUid: string;
  senderRole: 'user' | 'admin';
  senderName: string;
  text: string;
  attachments: string[];
  attachmentNames: string[];
  createdAtMs: number;
}

const SUPPORT_TICKETS_COLLECTION = 'supportTickets';
const SUPPORT_TICKET_MESSAGES_SUBCOLLECTION = 'messages';
const MAX_TICKET_ATTACHMENTS = 3;
const MAX_TICKET_ATTACHMENT_CHARS = 165000;

function parseSupportTicketDoc(id: string, data: Record<string, unknown>): SupportTicketRecord {
  const rawType = String(data.subjectType || 'other');
  const subjectType: SupportTicketSubjectType =
    rawType === 'verification' || rawType === 'deposit_withdrawal' ? rawType : 'other';
  const rawStatus = String(data.status || 'open');
  const status: SupportTicketStatus =
    rawStatus === 'answered' || rawStatus === 'closed' ? rawStatus : 'open';
  return {
    ticketId: String(data.ticketId || id),
    ownerUid: String(data.ownerUid || ''),
    accountUid: String(data.accountUid || ''),
    userEmail: String(data.userEmail || ''),
    userName: String(data.userName || 'Trader'),
    subjectType,
    subjectLabel: String(data.subjectLabel || 'Other issue'),
    subIssue: String(data.subIssue || ''),
    transactionId: String(data.transactionId || ''),
    transactionSummary: String(data.transactionSummary || ''),
    status,
    lastMessageText: String(data.lastMessageText || ''),
    lastMessageSenderRole: data.lastMessageSenderRole === 'admin' ? 'admin' : 'user',
    lastMessageAtMs: Number(data.lastMessageAtMs) || 0,
    unreadByAdmin: Math.max(0, Math.round(Number(data.unreadByAdmin) || 0)),
    unreadByUser: Math.max(0, Math.round(Number(data.unreadByUser) || 0)),
    createdAtMs: Number(data.createdAtMs) || 0,
  };
}

function parseSupportTicketMessageDoc(
  id: string,
  data: Record<string, unknown>
): SupportTicketMessageRecord {
  const rawAtts = Array.isArray(data.attachments)
    ? data.attachments.filter((x): x is string => typeof x === 'string').slice(0, MAX_TICKET_ATTACHMENTS)
    : [];
  const rawNames = Array.isArray(data.attachmentNames)
    ? data.attachmentNames.filter((x): x is string => typeof x === 'string').slice(0, MAX_TICKET_ATTACHMENTS)
    : [];
  return {
    messageId: String(data.messageId || id),
    ticketId: String(data.ticketId || ''),
    senderUid: String(data.senderUid || ''),
    senderRole: data.senderRole === 'admin' ? 'admin' : 'user',
    senderName: String(data.senderName || (data.senderRole === 'admin' ? 'Support Team' : 'Trader')),
    text: String(data.text || ''),
    attachments: rawAtts,
    attachmentNames: rawNames,
    createdAtMs: Number(data.createdAtMs) || 0,
  };
}

export async function compressSupportAttachment(
  file: File
): Promise<{ name: string; dataUrl: string } | null> {
  if (!file.type.startsWith('image/')) return null;
  if (file.size > 8 * 1024 * 1024) return null;
  const safeName = (file.name || 'attachment.jpg').trim().slice(0, 100);

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve(null);
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        resolve(null);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(null);
      img.onload = () => {
        const maxSides = [760, 620, 480];
        const qualities = [0.68, 0.56, 0.44];
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        for (const maxSide of maxSides) {
          let { width, height } = img;
          const longest = Math.max(width, height, 1);
          const scale = longest > maxSide ? maxSide / longest : 1;
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
          canvas.width = width;
          canvas.height = height;
          ctx.fillStyle = '#1C1F2D';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          for (const q of qualities) {
            const dataUrl = canvas.toDataURL('image/jpeg', q);
            if (dataUrl.length <= MAX_TICKET_ATTACHMENT_CHARS) {
              resolve({ name: safeName, dataUrl });
              return;
            }
          }
        }
        resolve(null);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function subscribeMySupportTickets(
  ownerUid: string,
  onData: (tickets: SupportTicketRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeIdForSupport(ownerUid, '', 128);
  if (!safeUid || !auth.currentUser?.emailVerified) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, SUPPORT_TICKETS_COLLECTION),
    where('ownerUid', '==', safeUid),
    limit(50)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => parseSupportTicketDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeAllSupportTickets(
  onData: (tickets: SupportTicketRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  if (!auth.currentUser?.emailVerified) {
    onData([]);
    return () => {};
  }
  const q = query(collection(db, SUPPORT_TICKETS_COLLECTION), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => parseSupportTicketDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export function subscribeSupportTicketMessages(
  ticketId: string,
  onData: (messages: SupportTicketMessageRecord[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeId = sanitizeIdForSupport(ticketId, '', 128);
  if (!safeId || !auth.currentUser?.emailVerified) {
    onData([]);
    return () => {};
  }
  const q = query(
    collection(db, SUPPORT_TICKETS_COLLECTION, safeId, SUPPORT_TICKET_MESSAGES_SUBCOLLECTION),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => parseSupportTicketMessageDoc(d.id, d.data() as Record<string, unknown>))
        .sort((a, b) => a.createdAtMs - b.createdAtMs);
      onData(list);
    },
    (err) => {
      if (onError) onError(err);
    }
  );
}

export async function createSupportTicket(params: {
  accountUid: string;
  userName: string;
  subjectType: SupportTicketSubjectType;
  subjectLabel: string;
  subIssue?: string;
  transactionId?: string;
  transactionSummary?: string;
  text: string;
  attachments?: Array<{ name: string; dataUrl: string }>;
}): Promise<string> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');

  const safeText = params.text.trim().slice(0, 2000);
  const validAtts = (params.attachments || [])
    .filter((a) => typeof a.dataUrl === 'string' && a.dataUrl.length <= 180000)
    .slice(0, MAX_TICKET_ATTACHMENTS);
  if (!safeText && validAtts.length === 0) throw new Error('MESSAGE_REQUIRED');

  const nowMs = Date.now();
  const ticketId = `TK${nowMs}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const messageId = `msg_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;

  const safeUserName = (params.userName || user.displayName || 'Trader').trim().slice(0, 120) || 'Trader';
  const safeEmail = (user.email || '').trim().slice(0, 160);
  const safeAccountUid = (params.accountUid || '').trim().slice(0, 32);
  const safeSubjectLabel = (params.subjectLabel || 'Other issue').trim().slice(0, 120);
  const safeSubIssue = (params.subIssue || '').trim().slice(0, 240);
  const safeTxId = (params.transactionId || '').trim().slice(0, 64);
  const safeTxSummary = (params.transactionSummary || '').trim().slice(0, 240);
  const previewText = (safeText || `Sent ${validAtts.length} attachment(s)`).slice(0, 500);

  const ticketRef = doc(db, SUPPORT_TICKETS_COLLECTION, ticketId);
  const msgRef = doc(
    db,
    SUPPORT_TICKETS_COLLECTION,
    ticketId,
    SUPPORT_TICKET_MESSAGES_SUBCOLLECTION,
    messageId
  );

  try {
    const batch = writeBatch(db);
    batch.set(ticketRef, {
      ticketId,
      ownerUid: user.uid,
      accountUid: safeAccountUid,
      userEmail: safeEmail,
      userName: safeUserName,
      subjectType: params.subjectType,
      subjectLabel: safeSubjectLabel,
      subIssue: safeSubIssue,
      transactionId: safeTxId,
      transactionSummary: safeTxSummary,
      status: 'open',
      lastMessageText: previewText,
      lastMessageSenderRole: 'user',
      lastMessageAtMs: nowMs,
      unreadByAdmin: 1,
      unreadByUser: 0,
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(msgRef, {
      messageId,
      ticketId,
      senderUid: user.uid,
      senderRole: 'user',
      senderName: safeUserName,
      text: safeText,
      attachments: validAtts.map((a) => a.dataUrl),
      attachmentNames: validAtts.map((a) => (a.name || 'image.jpg').slice(0, 120)),
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return ticketId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SUPPORT_TICKETS_COLLECTION}/${ticketId}`);
    throw error;
  }
}

export async function sendSupportTicketUserReply(params: {
  ticketId: string;
  userName: string;
  text: string;
  attachments?: Array<{ name: string; dataUrl: string }>;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeIdForSupport(params.ticketId, '', 128);
  const safeText = params.text.trim().slice(0, 2000);
  const validAtts = (params.attachments || [])
    .filter((a) => typeof a.dataUrl === 'string' && a.dataUrl.length <= 180000)
    .slice(0, MAX_TICKET_ATTACHMENTS);
  if (!safeId || (!safeText && validAtts.length === 0)) return;

  const nowMs = Date.now();
  const messageId = `usr_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const safeUserName = (params.userName || user.displayName || 'Trader').trim().slice(0, 120) || 'Trader';
  const previewText = (safeText || `Sent ${validAtts.length} attachment(s)`).slice(0, 500);
  const ticketRef = doc(db, SUPPORT_TICKETS_COLLECTION, safeId);
  const msgRef = doc(
    db,
    SUPPORT_TICKETS_COLLECTION,
    safeId,
    SUPPORT_TICKET_MESSAGES_SUBCOLLECTION,
    messageId
  );

  try {
    const snap = await getDoc(ticketRef);
    if (!snap.exists()) throw new Error('TICKET_NOT_FOUND');
    const prevUnread = Math.max(0, Math.round(Number(snap.data().unreadByAdmin) || 0));

    const batch = writeBatch(db);
    batch.update(ticketRef, {
      status: 'open',
      lastMessageText: previewText,
      lastMessageSenderRole: 'user',
      lastMessageAtMs: nowMs,
      unreadByAdmin: Math.min(999, prevUnread + 1),
      updatedAt: serverTimestamp(),
    });
    batch.set(msgRef, {
      messageId,
      ticketId: safeId,
      senderUid: user.uid,
      senderRole: 'user',
      senderName: safeUserName,
      text: safeText,
      attachments: validAtts.map((a) => a.dataUrl),
      attachmentNames: validAtts.map((a) => (a.name || 'image.jpg').slice(0, 120)),
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SUPPORT_TICKETS_COLLECTION}/${safeId}`);
  }
}

export async function sendSupportTicketAdminReply(params: {
  ticketId: string;
  text: string;
  attachments?: Array<{ name: string; dataUrl: string }>;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeIdForSupport(params.ticketId, '', 128);
  const safeText = params.text.trim().slice(0, 2000);
  const validAtts = (params.attachments || [])
    .filter((a) => typeof a.dataUrl === 'string' && a.dataUrl.length <= 180000)
    .slice(0, MAX_TICKET_ATTACHMENTS);
  if (!safeId || (!safeText && validAtts.length === 0)) return;

  const nowMs = Date.now();
  const messageId = `adm_${nowMs}_${Math.random().toString(36).slice(2, 8)}`;
  const previewText = (safeText || `Sent ${validAtts.length} attachment(s)`).slice(0, 500);
  const ticketRef = doc(db, SUPPORT_TICKETS_COLLECTION, safeId);
  const msgRef = doc(
    db,
    SUPPORT_TICKETS_COLLECTION,
    safeId,
    SUPPORT_TICKET_MESSAGES_SUBCOLLECTION,
    messageId
  );

  try {
    const snap = await getDoc(ticketRef);
    if (!snap.exists()) throw new Error('TICKET_NOT_FOUND');
    const prevUnreadUser = Math.max(0, Math.round(Number(snap.data().unreadByUser) || 0));

    const batch = writeBatch(db);
    batch.update(ticketRef, {
      status: 'answered',
      lastMessageText: previewText,
      lastMessageSenderRole: 'admin',
      lastMessageAtMs: nowMs,
      unreadByAdmin: 0,
      unreadByUser: Math.min(999, prevUnreadUser + 1),
      updatedAt: serverTimestamp(),
    });
    batch.set(msgRef, {
      messageId,
      ticketId: safeId,
      senderUid: user.uid,
      senderRole: 'admin',
      senderName: 'Support Team',
      text: safeText,
      attachments: validAtts.map((a) => a.dataUrl),
      attachmentNames: validAtts.map((a) => (a.name || 'image.jpg').slice(0, 120)),
      createdAtMs: nowMs,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${SUPPORT_TICKETS_COLLECTION}/${safeId}`);
  }
}

export async function setSupportTicketStatus(
  ticketId: string,
  status: SupportTicketStatus
): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error('AUTH_REQUIRED');
  const safeId = sanitizeIdForSupport(ticketId, '', 128);
  if (!safeId) return;
  const path = `${SUPPORT_TICKETS_COLLECTION}/${safeId}`;
  try {
    await updateDoc(doc(db, SUPPORT_TICKETS_COLLECTION, safeId), {
      status,
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markSupportTicketReadByAdmin(ticketId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeIdForSupport(ticketId, '', 128);
  if (!safeId) return;
  try {
    await updateDoc(doc(db, SUPPORT_TICKETS_COLLECTION, safeId), {
      unreadByAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient read-ack error
  }
}

export async function markSupportTicketReadByUser(ticketId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  const safeId = sanitizeIdForSupport(ticketId, '', 128);
  if (!safeId) return;
  try {
    await updateDoc(doc(db, SUPPORT_TICKETS_COLLECTION, safeId), {
      unreadByUser: 0,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Ignore transient read-ack error
  }
}
