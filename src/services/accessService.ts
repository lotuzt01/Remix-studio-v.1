import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  db,
  emailToDocId,
  generateSerialCodeString,
  handleFirestoreError,
  OperationType,
  OWNER_EMAIL,
} from '../firebase';

export type AccountRole = 'owner' | 'member';
export type AccountStatus = 'active' | 'revoked';
export type SerialCodeStatus = 'available' | 'used' | 'revoked';

export interface UserAccountRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: AccountRole;
  status: AccountStatus;
  activatedWithCode: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface SerialCodeRecord {
  code: string;
  label: string;
  allowedEmail: string;
  status: SerialCodeStatus;
  createdByUid: string;
  usedByUid: string;
  usedByEmail: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface AllowedEmailRecord {
  emailKey: string;
  email: string;
  note: string;
  status: AccountStatus;
  addedByUid: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

const VALID_CODE_REGEX = /^[A-Z0-9-]+$/;

export function isOwnerEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === OWNER_EMAIL);
}

export function normalizeSerialCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/\s+/g, '');
}

function sanitizeDisplayName(user: User): string {
  const fallback = (user.email || 'Pengguna Studio').split('@')[0] || 'Pengguna Studio';
  return (user.displayName || fallback).trim().slice(0, 120) || 'Pengguna Studio';
}

function sanitizePhotoUrl(user: User): string {
  const url = (user.photoURL || '').trim();
  if (!url || (!url.startsWith('https://') && !url.startsWith('http://'))) {
    return '';
  }
  return url.slice(0, 500);
}

export async function resolveOrBootstrapAccount(user: User): Promise<UserAccountRecord | null> {
  if (!user.email || !user.emailVerified) {
    return null;
  }

  const emailLower = user.email.trim().toLowerCase().slice(0, 120);
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  if (existingSnap.exists()) {
    return existingSnap.data() as UserAccountRecord;
  }

  // Case 1: Owner automatic master bootstrap
  if (isOwnerEmail(emailLower)) {
    const ownerDoc = {
      uid: user.uid,
      email: emailLower,
      displayName: sanitizeDisplayName(user),
      photoURL: sanitizePhotoUrl(user),
      role: 'owner' as const,
      status: 'active' as const,
      activatedWithCode: 'OWNER_MASTER',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(userRef, ownerDoc);
      const refreshed = await getDoc(userRef);
      return refreshed.data() as UserAccountRecord;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  }

  // Case 2: Pre-approved Google email allowlist check
  const emailKey = emailToDocId(emailLower);
  const allowPath = `allowedEmails/${emailKey}`;
  const allowRef = doc(db, 'allowedEmails', emailKey);
  let allowSnap;
  try {
    allowSnap = await getDoc(allowRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, allowPath);
  }

  if (allowSnap.exists()) {
    const allowData = allowSnap.data() as AllowedEmailRecord;
    if (allowData.status === 'active') {
      const memberDoc = {
        uid: user.uid,
        email: emailLower,
        displayName: sanitizeDisplayName(user),
        photoURL: sanitizePhotoUrl(user),
        role: 'member' as const,
        status: 'active' as const,
        activatedWithCode: 'PRE_APPROVED',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(userRef, memberDoc);
        const refreshed = await getDoc(userRef);
        return refreshed.data() as UserAccountRecord;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, userPath);
      }
    }
  }

  // Not yet activated -> user must submit a valid 1x serial code from the owner
  return null;
}

export async function redeemOneTimeSerialCode(
  user: User,
  rawCode: string
): Promise<UserAccountRecord> {
  if (!user.email || !user.emailVerified) {
    throw new Error('Akun Google Anda harus terverifikasi sebelum mengaktifkan kode serial.');
  }

  const code = normalizeSerialCode(rawCode);
  if (code.length < 8 || code.length > 64 || !VALID_CODE_REGEX.test(code)) {
    throw new Error('Format kode serial tidak valid. Contoh: RMX-XXXX-XXXX-XXXX.');
  }

  const emailLower = user.email.trim().toLowerCase().slice(0, 120);
  const serialRef = doc(db, 'serialCodes', code);
  const userRef = doc(db, 'users', user.uid);

  // Verify the serial code exists and is available before committing the atomic batch
  let serialSnap;
  try {
    serialSnap = await getDoc(serialRef);
  } catch {
    throw new Error(
      'Kode serial tidak ditemukan, sudah pernah dipakai (1x aktivasi), dicabut, atau terkunci untuk email Google lain.'
    );
  }

  if (!serialSnap.exists()) {
    throw new Error('Kode serial tidak ditemukan. Periksa kembali kode dari pemilik studio.');
  }

  const serialData = serialSnap.data() as SerialCodeRecord;
  if (serialData.status === 'used') {
    throw new Error('Kode serial ini sudah pernah digunakan (hanya berlaku 1x aktivasi).');
  }
  if (serialData.status === 'revoked') {
    throw new Error('Kode serial ini telah dicabut oleh pemilik studio.');
  }
  if (serialData.allowedEmail && serialData.allowedEmail !== emailLower) {
    throw new Error(
      `Kode serial ini hanya diperuntukkan bagi akun Google ${serialData.allowedEmail}.`
    );
  }

  // Atomic 1x activation: mark serial code used AND register user account in a single transaction batch
  const batch = writeBatch(db);
  batch.update(serialRef, {
    status: 'used',
    usedByUid: user.uid,
    usedByEmail: emailLower,
    updatedAt: serverTimestamp(),
  });
  batch.set(userRef, {
    uid: user.uid,
    email: emailLower,
    displayName: sanitizeDisplayName(user),
    photoURL: sanitizePhotoUrl(user),
    role: 'member',
    status: 'active',
    activatedWithCode: code,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `serialCodes/${code}`);
  }

  try {
    const createdUser = await getDoc(userRef);
    return createdUser.data() as UserAccountRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }
}

export async function createOwnerSerialCode(
  ownerUid: string,
  options: { label?: string; allowedEmail?: string }
): Promise<string> {
  const code = generateSerialCodeString();
  const safeLabel = (options.label || '').trim().slice(0, 120);
  const safeEmail = (options.allowedEmail || '').trim().toLowerCase().slice(0, 120);

  if (safeEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(safeEmail)) {
    throw new Error('Format email Google tujuan tidak valid.');
  }

  const path = `serialCodes/${code}`;
  try {
    await setDoc(doc(db, 'serialCodes', code), {
      code,
      label: safeLabel,
      allowedEmail: safeEmail,
      status: 'available',
      createdByUid: ownerUid,
      usedByUid: '',
      usedByEmail: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function setSerialCodeStatus(
  codeId: string,
  status: SerialCodeStatus
): Promise<void> {
  const path = `serialCodes/${codeId}`;
  try {
    await updateDoc(doc(db, 'serialCodes', codeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeSerialCode(codeId: string): Promise<void> {
  const path = `serialCodes/${codeId}`;
  try {
    await deleteDoc(doc(db, 'serialCodes', codeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertAllowedEmail(
  ownerUid: string,
  email: string,
  note: string
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Masukkan alamat email Google yang valid.');
  }
  const emailKey = emailToDocId(cleanEmail);
  const path = `allowedEmails/${emailKey}`;
  const ref = doc(db, 'allowedEmails', emailKey);

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        status: 'active',
        note: note.trim().slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        emailKey,
        email: cleanEmail,
        note: note.trim().slice(0, 120),
        status: 'active',
        addedByUid: ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setAllowedEmailStatus(
  emailKey: string,
  status: AccountStatus
): Promise<void> {
  const path = `allowedEmails/${emailKey}`;
  try {
    await updateDoc(doc(db, 'allowedEmails', emailKey), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeAllowedEmail(emailKey: string): Promise<void> {
  const path = `allowedEmails/${emailKey}`;
  try {
    await deleteDoc(doc(db, 'allowedEmails', emailKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setUserAccountStatus(uid: string, status: AccountStatus): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeUserAccount(uid: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeOwnerDirectory(handlers: {
  onSerialCodes: (items: SerialCodeRecord[]) => void;
  onUsers: (items: UserAccountRecord[]) => void;
  onAllowedEmails: (items: AllowedEmailRecord[]) => void;
  onError: (err: Error) => void;
}): () => void {
  const unsubCodes = onSnapshot(
    query(collection(db, 'serialCodes'), orderBy('createdAt', 'desc')),
    (snap) => {
      handlers.onSerialCodes(snap.docs.map((d) => d.data() as SerialCodeRecord));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'serialCodes');
      } catch (e) {
        handlers.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const unsubUsers = onSnapshot(
    query(collection(db, 'users'), orderBy('createdAt', 'desc')),
    (snap) => {
      handlers.onUsers(snap.docs.map((d) => d.data() as UserAccountRecord));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'users');
      } catch (e) {
        handlers.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  const unsubAllowed = onSnapshot(
    query(collection(db, 'allowedEmails'), orderBy('createdAt', 'desc')),
    (snap) => {
      handlers.onAllowedEmails(snap.docs.map((d) => d.data() as AllowedEmailRecord));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'allowedEmails');
      } catch (e) {
        handlers.onError(e instanceof Error ? e : new Error(String(e)));
      }
    }
  );

  return () => {
    unsubCodes();
    unsubUsers();
    unsubAllowed();
  };
}
