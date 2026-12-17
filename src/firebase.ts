import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
let firestoreInstance: Firestore;
try {
  firestoreInstance = initializeFirestore(
    app,
    {
      experimentalForceLongPolling: true,
    },
    firebaseConfig.firestoreDatabaseId
  );
} catch {
  firestoreInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}
export const db = firestoreInstance;
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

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
