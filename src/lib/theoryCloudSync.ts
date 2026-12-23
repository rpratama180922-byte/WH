import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { app } from './firebase.ts';
import { OperationType, handleFirestoreError } from './firestoreStore.ts';
import type { TheoryProgressState } from './investmentTheoriesTypes.ts';
import type { TheoryCertificateRecord, TheoryCertificateScope } from './theoryLearningPaths.ts';
import {
  parseTutorMessagesSafe,
  sanitizeTutorId,
  serializeTutorMessagesSafe,
  type TheoryTutorThread,
} from './theoryTutorStore.ts';
import {
  parseClinicEntriesSafe,
  serializeClinicEntriesSafe,
  type TheoryClinicState,
} from './theoryPortfolioClinic.ts';

const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);

const CSV_ID_PATTERN = /^[a-zA-Z0-9_,-]*$/;
const MAX_MASTERED_CSV = 30_000;
const MAX_BOOKMARKED_CSV = 15_000;
const MAX_QUIZ_CSV = 30_000;

function sanitizeIdsToCsv(ids: string[], maxLen: number): string {
  const unique = Array.from(new Set(ids.filter((id) => /^[a-zA-Z0-9_-]{1,32}$/.test(id))));
  let out = '';
  for (const id of unique) {
    const next = out ? `${out},${id}` : id;
    if (next.length > maxLen) break;
    out = next;
  }
  return CSV_ID_PATTERN.test(out) ? out : '';
}

function parseCsvToIds(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw.trim()) return [];
  return Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter((s) => /^[a-zA-Z0-9_-]{1,32}$/.test(s))
    )
  );
}

function clipStr(value: string | null | undefined, maxLen: number): string {
  return (value ?? '').trim().slice(0, maxLen);
}

export function mergeTheoryProgress(
  local: TheoryProgressState,
  cloud: TheoryProgressState | null
): TheoryProgressState {
  if (!cloud) return local;
  const masteredIds = Array.from(new Set([...local.masteredIds, ...cloud.masteredIds]));
  const bookmarkedIds = Array.from(new Set([...local.bookmarkedIds, ...cloud.bookmarkedIds]));
  const quizCorrectIds = Array.from(new Set([...local.quizCorrectIds, ...cloud.quizCorrectIds]));
  const lastStudyDate =
    !local.lastStudyDate
      ? cloud.lastStudyDate
      : !cloud.lastStudyDate
        ? local.lastStudyDate
        : local.lastStudyDate >= cloud.lastStudyDate
          ? local.lastStudyDate
          : cloud.lastStudyDate;
  return {
    masteredIds,
    bookmarkedIds,
    quizCorrectIds,
    lastViewedId: cloud.lastViewedId || local.lastViewedId,
    streakDays: Math.max(1, local.streakDays || 1, cloud.streakDays || 1),
    lastStudyDate,
  };
}

export async function fetchCloudTheoryProgress(uid: string): Promise<TheoryProgressState | null> {
  const path = `users/${uid}/learningProgress/default`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      masteredIds: parseCsvToIds(d.masteredIdsCsv),
      bookmarkedIds: parseCsvToIds(d.bookmarkedIdsCsv),
      quizCorrectIds: parseCsvToIds(d.quizCorrectIdsCsv),
      lastViewedId: typeof d.lastViewedId === 'string' && d.lastViewedId ? d.lastViewedId : null,
      streakDays:
        typeof d.streakDays === 'number' && Number.isFinite(d.streakDays)
          ? Math.max(1, Math.min(36_500, Math.round(d.streakDays)))
          : 1,
      lastStudyDate: typeof d.lastStudyDate === 'string' && d.lastStudyDate ? d.lastStudyDate : null,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudTheoryProgress(
  uid: string,
  state: TheoryProgressState,
  activePathId?: string | null
): Promise<void> {
  const path = `users/${uid}/learningProgress/default`;
  const ref = doc(db, path);
  const payload = {
    id: 'default',
    ownerId: uid,
    masteredIdsCsv: sanitizeIdsToCsv(state.masteredIds, MAX_MASTERED_CSV),
    bookmarkedIdsCsv: sanitizeIdsToCsv(state.bookmarkedIds, MAX_BOOKMARKED_CSV),
    quizCorrectIdsCsv: sanitizeIdsToCsv(state.quizCorrectIds, MAX_QUIZ_CSV),
    lastViewedId: clipStr(state.lastViewedId, 60),
    activePathId: clipStr(activePathId, 60),
    streakDays: Math.max(1, Math.min(36_500, Math.round(state.streakDays || 1))),
    lastStudyDate: clipStr(state.lastStudyDate, 20),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const { id: _id, ownerId: _ownerId, ...mutableFields } = payload;
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function fetchCloudCertificates(uid: string): Promise<TheoryCertificateRecord[]> {
  const colPath = `users/${uid}/learningCertificates`;
  try {
    // Filter explicitly by ownerId to satisfy firestore.rules list rule without
    // requiring a composite index on (ownerId, issuedAt). Sort client-side.
    const q = query(collection(db, colPath), where('ownerId', '==', uid), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        const rawIssued = data.issuedAt as { toDate?: () => Date } | string | undefined;
        const issuedAtIso =
          typeof rawIssued === 'string'
            ? rawIssued
            : rawIssued?.toDate
              ? rawIssued.toDate().toISOString()
              : new Date().toISOString();
        const scopeType: TheoryCertificateScope =
          data.scopeType === 'path' || data.scopeType === 'domain' || data.scopeType === 'library'
            ? data.scopeType
            : 'path';
        return {
          id: String(data.id ?? d.id),
          scopeType,
          scopeId: String(data.scopeId ?? ''),
          scopeTitle: String(data.scopeTitle ?? ''),
          learnerName: String(data.learnerName ?? 'Pembelajar WealthRio'),
          scorePct: typeof data.scorePct === 'number' ? data.scorePct : 0,
          correctCount: typeof data.correctCount === 'number' ? data.correctCount : 0,
          totalQuestions: typeof data.totalQuestions === 'number' ? data.totalQuestions : 0,
          certificateCode: String(data.certificateCode ?? ''),
          issuedAtIso,
        };
      })
      .sort((a, b) => Date.parse(b.issuedAtIso) - Date.parse(a.issuedAtIso))
      .slice(0, 50);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function saveCloudCertificate(
  uid: string,
  cert: TheoryCertificateRecord
): Promise<void> {
  const safeId = cert.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `cert-${Date.now()}`;
  const path = `users/${uid}/learningCertificates/${safeId}`;
  const safeCode = cert.certificateCode.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40) || 'WR-CERT-000000';
  try {
    await setDoc(doc(db, path), {
      id: safeId,
      ownerId: uid,
      scopeType: cert.scopeType,
      scopeId: clipStr(cert.scopeId, 80),
      scopeTitle: clipStr(cert.scopeTitle, 160),
      learnerName: clipStr(cert.learnerName, 100) || 'Pembelajar WealthRio',
      scorePct: Math.max(0, Math.min(100, Math.round(cert.scorePct))),
      correctCount: Math.max(0, Math.min(50, Math.round(cert.correctCount))),
      totalQuestions: Math.max(1, Math.min(50, Math.round(cert.totalQuestions))),
      certificateCode: safeCode,
      issuedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function fetchCloudTutorThreads(uid: string): Promise<TheoryTutorThread[]> {
  const colPath = `users/${uid}/learningTutorThreads`;
  try {
    const q = query(collection(db, colPath), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          theoryId: String(data.theoryId ?? 'theory-0001'),
          theoryCode: String(data.theoryCode ?? 'WR-0001'),
          theoryTitle: String(data.theoryTitle ?? 'Teori Investasi'),
          symbol: typeof data.symbol === 'string' ? data.symbol : '',
          title: String(data.title ?? 'Diskusi Teori'),
          messages: parseTutorMessagesSafe(data.messagesJson),
          updatedAtIso:
            typeof data.updatedAtIso === 'string' && data.updatedAtIso
              ? data.updatedAtIso
              : new Date().toISOString(),
        };
      })
      .sort((a, b) => Date.parse(b.updatedAtIso) - Date.parse(a.updatedAtIso))
      .slice(0, 25);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colPath);
  }
}

export async function saveCloudTutorThread(
  uid: string,
  thread: TheoryTutorThread
): Promise<void> {
  const safeId = sanitizeTutorId(thread.id);
  const path = `users/${uid}/learningTutorThreads/${safeId}`;
  const ref = doc(db, path);
  const { messagesJson, keptMessages } = serializeTutorMessagesSafe(thread.messages);

  const mutableFields = {
    theoryId: clipStr(thread.theoryId, 40).replace(/[^a-zA-Z0-9_-]/g, '') || 'theory-0001',
    theoryCode: clipStr(thread.theoryCode, 32) || 'WR-0001',
    theoryTitle: clipStr(thread.theoryTitle, 240) || 'Teori Investasi',
    symbol: clipStr(thread.symbol, 16).toUpperCase(),
    title: clipStr(thread.title, 200) || 'Diskusi Teori',
    messageCount: Math.max(0, Math.min(50, keptMessages.length)),
    messagesJson,
    updatedAtIso: clipStr(thread.updatedAtIso, 40) || new Date().toISOString(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCloudTutorThread(uid: string, threadId: string): Promise<void> {
  const safeId = sanitizeTutorId(threadId);
  const path = `users/${uid}/learningTutorThreads/${safeId}`;
  try {
    await deleteDoc(doc(db, path));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchCloudClinicState(uid: string): Promise<TheoryClinicState | null> {
  const path = `users/${uid}/learningClinic/default`;
  try {
    const snap = await getDoc(doc(db, path));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      entries: parseClinicEntriesSafe(data.entriesJson),
      updatedAtIso:
        typeof data.updatedAtIso === 'string' && data.updatedAtIso
          ? data.updatedAtIso
          : new Date().toISOString(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveCloudClinicState(
  uid: string,
  state: TheoryClinicState
): Promise<void> {
  const path = `users/${uid}/learningClinic/default`;
  const ref = doc(db, path);
  const { entriesJson, entryCount } = serializeClinicEntriesSafe(state.entries);
  const mutableFields = {
    entriesJson,
    entryCount: Math.max(0, Math.min(40, entryCount)),
    updatedAtIso: clipStr(state.updatedAtIso, 40) || new Date().toISOString(),
  };

  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        ...mutableFields,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: 'default',
        ownerId: uid,
        ...mutableFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}


