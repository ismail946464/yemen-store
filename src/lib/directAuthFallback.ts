import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  where
} from 'firebase/firestore';
import { db } from '../firebase';

export const MASTER_ADMIN_EMAIL = '1ismaai0lll@gmail.com';
export const MASTER_ADMIN_DEFAULT_PASS = 'Admin@Yemen2026';
export const MASTER_ADMIN_UID = 'MQAwCYqFztd2PZbV1fRMxKRqoYX2';

export interface DirectStoreAccount {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  photoURL?: string;
  password: string;
  passwordHash?: string;
  role: 'admin' | 'store' | 'user' | 'delivery';
  status: 'active' | 'suspended';
  pointsBalance: number;
  agreedToDisclaimer: boolean;
  createdAt: string;
  lastLoginAt: string;
}

// Pure JS SHA-256 fallback for WebViews without crypto.subtle
function sha256Fallback(ascii: string): string {
  const bytes = new TextEncoder().encode(ascii);
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';

  const words: number[] = [];
  const asciiBitLength = bytes.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;

  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  const padded = new Uint8Array(((bytes.length + 8) >> 6) * 64 + 64);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, asciiBitLength >>> 0, false);
  view.setUint32(padded.length - 8, Math.floor(asciiBitLength / maxWord), false);

  for (let i = 0; i < padded.length; i += 4) {
    words.push(view.getUint32(i, false));
  }

  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);

    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];

      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);

      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));

      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }

    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

export async function sha256Hex(value: string): Promise<string> {
  const input = value;
  try {
    if (typeof window !== 'undefined' && window.crypto?.subtle) {
      const data = new TextEncoder().encode(input);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback to pure JS implementation
  }
  return sha256Fallback(input);
}

export async function getAccountDocIdClient(email: string): Promise<string> {
  const hash = await sha256Hex(email.trim().toLowerCase());
  return `acc_${hash.slice(0, 24)}`;
}

export async function hashPasswordClient(password: string): Promise<string> {
  return sha256Hex(password.trim());
}

export function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as any;
  if (w.Capacitor?.isNativePlatform?.()) return true;
  if (window.location.protocol === 'capacitor:' || window.location.protocol === 'file:') return true;
  if (window.location.hostname === 'localhost' && !window.location.port) return true;
  return false;
}

function getConfiguredRemoteApiBase(settings?: Record<string, any> | null): string {
  const envUrl = String((import.meta as any).env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && /^https?:\/\//i.test(envUrl)) {
    return envUrl;
  }
  const pubUrl = String(settings?.storePublicUrl || '').trim().replace(/\/+$/, '');
  if (pubUrl && /^https:\/\//i.test(pubUrl) && !pubUrl.includes('localhost') && !pubUrl.includes('127.0.0.1')) {
    return pubUrl;
  }
  return '';
}

export interface ApiJsonAttempt {
  available: boolean;
  ok: boolean;
  status: number;
  data?: any;
}

export function shouldFallbackFromApiAttempt(attempt: ApiJsonAttempt): boolean {
  return (
    !attempt.available ||
    !attempt.data ||
    attempt.status === 401 ||
    attempt.status === 403 ||
    attempt.status >= 500
  );
}

export async function tryApiJson(
  path: string,
  options: RequestInit = {},
  settings?: Record<string, any> | null
): Promise<ApiJsonAttempt> {
  const isNative = isNativeCapacitorRuntime();
  let targetUrl = path;

  if (isNative) {
    const remoteBase = getConfiguredRemoteApiBase(settings);
    if (!remoteBase) {
      return { available: false, ok: false, status: 0 };
    }
    targetUrl = `${remoteBase}${path.startsWith('/') ? path : `/${path}`}`;
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), isNative ? 4500 : 12000);

  try {
    const res = await fetch(targetUrl, {
      ...options,
      signal: controller.signal
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { available: false, ok: false, status: res.status };
    }
    const data = await res.json();
    return { available: true, ok: res.ok, status: res.status, data };
  } catch {
    return { available: false, ok: false, status: 0 };
  } finally {
    window.clearTimeout(timeout);
  }
}

async function getAccountFromFirestore(email: string): Promise<{
  account: DirectStoreAccount | null;
  networkError?: string;
}> {
  const normalizedEmail = email.trim().toLowerCase();
  const docId = await getAccountDocIdClient(normalizedEmail);
  const isMaster = normalizedEmail === MASTER_ADMIN_EMAIL;
  let lastErrorMsg = '';

  try {
    const accSnap = await getDoc(doc(db, 'storeAccounts', docId));
    if (accSnap.exists()) {
      const acc = accSnap.data() as DirectStoreAccount;
      if (isMaster) {
        acc.uid = MASTER_ADMIN_UID;
        acc.role = 'admin';
      }
      return { account: acc };
    }
  } catch (err: any) {
    lastErrorMsg = err?.message || 'Firestore read failed';
  }

  try {
    const targetUid = isMaster ? MASTER_ADMIN_UID : `u_${docId.slice(4)}`;
    let userSnap = await getDoc(doc(db, 'users', targetUid));
    let foundUid = targetUid;

    if (!userSnap.exists()) {
      const q = query(collection(db, 'users'), where('email', '==', normalizedEmail));
      const qSnap = await getDocs(q);
      if (!qSnap.empty) {
        userSnap = qSnap.docs[0];
        foundUid = userSnap.id;
      }
    }

    if (userSnap.exists()) {
      const u = userSnap.data() || {};
      return {
        account: {
          uid: isMaster ? MASTER_ADMIN_UID : foundUid,
          email: normalizedEmail,
          name: String(u.name || (isMaster ? 'Ismail Ali' : 'مستخدم')).slice(0, 100),
          phone: String(u.phone || '').slice(0, 50),
          photoURL: String(u.photoURL || ''),
          password: isMaster ? MASTER_ADMIN_DEFAULT_PASS : '',
          passwordHash: isMaster ? await hashPasswordClient(MASTER_ADMIN_DEFAULT_PASS) : '',
          role: isMaster ? 'admin' : ((u.role as any) || 'user'),
          status: 'active',
          pointsBalance: Number(u.pointsBalance || 0),
          agreedToDisclaimer: true,
          createdAt: u.createdAt || new Date().toISOString(),
          lastLoginAt: new Date().toISOString()
        }
      };
    }
  } catch (err: any) {
    lastErrorMsg = err?.message || lastErrorMsg;
  }

  if (isMaster) {
    return {
      account: {
        uid: MASTER_ADMIN_UID,
        email: MASTER_ADMIN_EMAIL,
        name: 'Ismail Ali',
        phone: '',
        photoURL: '',
        password: MASTER_ADMIN_DEFAULT_PASS,
        passwordHash: await hashPasswordClient(MASTER_ADMIN_DEFAULT_PASS),
        role: 'admin',
        status: 'active',
        pointsBalance: 10000,
        agreedToDisclaimer: true,
        createdAt: '2026-01-01T00:00:00.000Z',
        lastLoginAt: new Date().toISOString()
      }
    };
  }

  return { account: null, networkError: lastErrorMsg || undefined };
}

async function saveAccountToFirestore(account: DirectStoreAccount): Promise<void> {
  const normalizedEmail = account.email.trim().toLowerCase();
  const docId = await getAccountDocIdClient(normalizedEmail);
  const isMaster = normalizedEmail === MASTER_ADMIN_EMAIL;

  if (isMaster) {
    account.uid = MASTER_ADMIN_UID;
    account.role = 'admin';
    if (!account.name) account.name = 'Ismail Ali';
  }

  const sanitizedAccount: DirectStoreAccount = {
    uid: account.uid.slice(0, 128),
    email: normalizedEmail.slice(0, 200),
    name: String(account.name || 'مستخدم').trim().slice(0, 100),
    phone: String(account.phone || '').trim().slice(0, 50),
    photoURL: String(account.photoURL || ''),
    password: String(account.password || '').slice(0, 100),
    passwordHash: account.passwordHash || (account.password ? await hashPasswordClient(account.password) : ''),
    role: account.role,
    status: account.status || 'active',
    pointsBalance: Number(account.pointsBalance || 0),
    agreedToDisclaimer: Boolean(account.agreedToDisclaimer),
    createdAt: account.createdAt || new Date().toISOString(),
    lastLoginAt: account.lastLoginAt || new Date().toISOString()
  };

  await setDoc(doc(db, 'storeAccounts', docId), sanitizedAccount, { merge: true });

  await setDoc(
    doc(db, 'users', sanitizedAccount.uid),
    {
      name: sanitizedAccount.name,
      email: sanitizedAccount.email,
      phone: sanitizedAccount.phone || '',
      photoURL: sanitizedAccount.photoURL || '',
      role: sanitizedAccount.role,
      pointsBalance: sanitizedAccount.pointsBalance,
      agreedToDisclaimer: sanitizedAccount.agreedToDisclaimer,
      createdAt: sanitizedAccount.createdAt,
      lastSeen: sanitizedAccount.lastLoginAt,
      isOnline: true
    },
    { merge: true }
  );
}

export async function directLoginWithFirestore(email: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const trimmedPassword = password.trim();

  if (!normalizedEmail || !trimmedPassword) {
    return {
      success: false,
      message: 'يرجى كتابة البريد الإلكتروني وكلمة المرور المسجلة الخاصة بك.'
    };
  }

  const { account, networkError } = await getAccountFromFirestore(normalizedEmail);
  if (!account) {
    if (networkError) {
      return {
        success: false,
        message: 'تعذر الاتصال بقاعدة البيانات، يرجى التحقق من اتصالك بالإنترنت والمحاولة مجدداً.'
      };
    }
    return {
      success: false,
      message: 'لم يتم العثور على حساب مسجل بهذا البريد. يرجى التأكد من البريد أو إنشاء حساب جديد.'
    };
  }

  if (account.status === 'suspended') {
    return {
      success: false,
      message: 'هذا الحساب موقوف حالياً من قبل إدارة المتجر.'
    };
  }

  const incomingHash = await hashPasswordClient(trimmedPassword);
  const isCorrect =
    (account.password && account.password === trimmedPassword) ||
    (account.passwordHash && account.passwordHash === incomingHash);

  if (!isCorrect) {
    return {
      success: false,
      message: 'كلمة المرور غير صحيحة. يرجى إدخال كلمة المرور التي استلمتها عند التسجيل بدقة.'
    };
  }

  account.lastLoginAt = new Date().toISOString();
  await saveAccountToFirestore(account).catch(() => {});

  return {
    success: true,
    message: 'تم تسجيل الدخول بنجاح',
    user: {
      uid: account.uid,
      email: account.email,
      displayName: account.name,
      name: account.name,
      phone: account.phone || '',
      photoURL: account.photoURL || '',
      role: account.role,
      pointsBalance: account.pointsBalance || 0,
      agreedToDisclaimer: Boolean(account.agreedToDisclaimer),
      createdAt: account.createdAt
    }
  };
}

export async function directRegisterWithFirestore(input: {
  email: string;
  name?: string;
  password?: string;
  phone?: string;
  photoURL?: string;
}) {
  const normalizedEmail = String(input.email || '').trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { success: false, message: 'يرجى إدخال بريد إلكتروني صالح.' };
  }

  const docId = await getAccountDocIdClient(normalizedEmail);
  const accSnap = await getDoc(doc(db, 'storeAccounts', docId));
  if (accSnap.exists()) {
    return {
      success: false,
      message: 'عذراً، هذا البريد مسجل مسبقاً في النظام. لا يمكن تسجيل أكثر من حساب بنفس البريد. يرجى تسجيل الدخول بحسابك.'
    };
  }

  try {
    const q = query(collection(db, 'users'), where('email', '==', normalizedEmail));
    const uSnap = await getDocs(q);
    if (!uSnap.empty) {
      return {
        success: false,
        message: 'عذراً، هذا البريد مسجل مسبقاً في النظام. لا يمكن تسجيل أكثر من حساب بنفس البريد. يرجى تسجيل الدخول بحسابك.'
      };
    }
  } catch {}

  const userPassword = String(input.password || '').trim();
  if (userPassword && userPassword.length < 4) {
    return {
      success: false,
      message: 'كلمة المرور قصيرة جداً. يرجى اختيار كلمة مرور من 4 خانات على الأقل.'
    };
  }

  const password = userPassword || `MH-${Math.floor(100000 + Math.random() * 900000)}`;
  const displayName = (String(input.name || '').trim() || normalizedEmail.split('@')[0] || 'مستخدم').slice(0, 100);
  const isMaster = normalizedEmail === MASTER_ADMIN_EMAIL;
  const uid = isMaster ? MASTER_ADMIN_UID : `u_${docId.slice(4)}`;
  const nowIso = new Date().toISOString();

  const newAccount: DirectStoreAccount = {
    uid,
    email: normalizedEmail,
    name: displayName,
    phone: String(input.phone || '').trim().slice(0, 50),
    photoURL: String(input.photoURL || ''),
    password,
    passwordHash: await hashPasswordClient(password),
    role: isMaster ? 'admin' : 'user',
    status: 'active',
    pointsBalance: 0,
    agreedToDisclaimer: true,
    createdAt: nowIso,
    lastLoginAt: nowIso
  };

  await saveAccountToFirestore(newAccount);

  return {
    success: true,
    message: 'تم إنشاء حسابك في المتجر بنجاح!',
    password,
    user: {
      uid,
      email: normalizedEmail,
      displayName,
      name: displayName,
      phone: newAccount.phone || '',
      photoURL: newAccount.photoURL || '',
      role: newAccount.role,
      pointsBalance: 0,
      agreedToDisclaimer: true,
      createdAt: nowIso
    }
  };
}

export async function directUpdateProfileWithFirestore(input: {
  email: string;
  name?: string;
  phone?: string;
  photoURL?: string;
}) {
  const normalizedEmail = String(input.email || '').trim().toLowerCase();
  if (!normalizedEmail) {
    return { success: false, message: 'البريد الإلكتروني مطلوب' };
  }

  const { account } = await getAccountFromFirestore(normalizedEmail);
  if (!account) {
    return { success: false, message: 'لم يتم العثور على الحساب' };
  }

  if (input.name !== undefined && input.name.trim()) account.name = input.name.trim().slice(0, 100);
  if (input.phone !== undefined) account.phone = input.phone.trim().slice(0, 50);
  if (input.photoURL !== undefined) account.photoURL = input.photoURL.trim();

  await saveAccountToFirestore(account);

  return {
    success: true,
    message: 'تم تحديث الملف الشخصي بنجاح',
    user: {
      uid: account.uid,
      email: account.email,
      displayName: account.name,
      name: account.name,
      phone: account.phone || '',
      photoURL: account.photoURL || '',
      role: account.role,
      pointsBalance: account.pointsBalance || 0,
      agreedToDisclaimer: true,
      createdAt: account.createdAt
    }
  };
}

export async function directChangePasswordWithFirestore(input: {
  email: string;
  newPassword: string;
  currentPassword?: string;
  isAdmin?: boolean;
}) {
  const normalizedEmail = String(input.email || '').trim().toLowerCase();
  const newPass = String(input.newPassword || '').trim();

  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { success: false, message: 'البريد الإلكتروني غير صالح' };
  }
  if (!newPass || newPass.length < 4) {
    return { success: false, message: 'يجب ألا تقل كلمة المرور الجديدة عن 4 أحرف' };
  }

  const { account } = await getAccountFromFirestore(normalizedEmail);
  if (!account) {
    return { success: false, message: 'لم يتم العثور على الحساب' };
  }

  const cur = String(input.currentPassword || '').trim();
  if (cur && (account.password || account.passwordHash)) {
    const curHash = await hashPasswordClient(cur);
    const matches = account.password === cur || account.passwordHash === curHash;
    if (!matches && !input.isAdmin) {
      return { success: false, message: 'كلمة المرور الحالية غير صحيحة' };
    }
  }

  account.password = newPass.slice(0, 100);
  account.passwordHash = await hashPasswordClient(account.password);
  await saveAccountToFirestore(account);

  return { success: true, message: 'تم تغيير وتحديث كلمة المرور بنجاح' };
}

async function ensureStoreProfileDoc(account: DirectStoreAccount) {
  if (account.role !== 'store' || !account.uid) return;
  try {
    const profileRef = doc(db, 'storeProfiles', account.uid);
    const snap = await getDoc(profileRef);
    if (!snap.exists()) {
      await setDoc(
        profileRef,
        {
          storeName: account.name || 'متجر جديد',
          ownerName: account.name || 'تاجر',
          phone: account.phone || '',
          email: account.email,
          verified: false,
          createdAt: account.createdAt || new Date().toISOString()
        },
        { merge: true }
      );
    }
  } catch {
    // non-fatal
  }
}

export async function directAdminListAccounts(): Promise<{
  success: boolean;
  accounts: DirectStoreAccount[];
}> {
  const byEmail = new Map<string, DirectStoreAccount>();

  try {
    const snap = await getDocs(collection(db, 'storeAccounts'));
    snap.forEach((d) => {
      const acc = d.data() as DirectStoreAccount;
      if (acc?.email) {
        const key = acc.email.trim().toLowerCase();
        byEmail.set(key, {
          ...acc,
          email: key,
          uid: key === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : acc.uid,
          role: key === MASTER_ADMIN_EMAIL ? 'admin' : acc.role || 'user'
        });
      }
    });
  } catch {
    // continue and read users fallback
  }

  try {
    const usersSnap = await getDocs(collection(db, 'users'));
    usersSnap.forEach((d) => {
      const u = d.data() || {};
      const email = String(u.email || '').trim().toLowerCase();
      if (!email) return;
      const existing = byEmail.get(email);
      if (!existing) {
        byEmail.set(email, {
          uid: email === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : d.id,
          email,
          name: String(u.name || email.split('@')[0] || 'مستخدم'),
          phone: String(u.phone || ''),
          photoURL: String(u.photoURL || ''),
          password: email === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_DEFAULT_PASS : '',
          passwordHash: '',
          role: email === MASTER_ADMIN_EMAIL ? 'admin' : ((u.role as any) || 'user'),
          status: 'active',
          pointsBalance: Number(u.pointsBalance || 0),
          agreedToDisclaimer: Boolean(u.agreedToDisclaimer),
          createdAt: String(u.createdAt || new Date().toISOString()),
          lastLoginAt: String(u.lastSeen || u.createdAt || new Date().toISOString())
        });
      } else if (u.role && existing.role !== 'admin' && u.role === 'admin') {
        existing.role = 'admin';
      }
    });
  } catch {
    // ignore
  }

  if (!byEmail.has(MASTER_ADMIN_EMAIL)) {
    byEmail.set(MASTER_ADMIN_EMAIL, {
      uid: MASTER_ADMIN_UID,
      email: MASTER_ADMIN_EMAIL,
      name: 'Ismail Ali',
      phone: '',
      photoURL: '',
      password: MASTER_ADMIN_DEFAULT_PASS,
      passwordHash: await hashPasswordClient(MASTER_ADMIN_DEFAULT_PASS),
      role: 'admin',
      status: 'active',
      pointsBalance: 10000,
      agreedToDisclaimer: true,
      createdAt: '2026-01-01T00:00:00.000Z',
      lastLoginAt: new Date().toISOString()
    });
  }

  const list = Array.from(byEmail.values());
  list.sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime());
  return { success: true, accounts: list };
}

export async function directAdminCreateAccount(payload: {
  email: string;
  name: string;
  password?: string;
  role?: 'admin' | 'store' | 'user' | 'delivery';
  phone?: string;
}) {
  try {
    const normalizedEmail = String(payload.email || '').trim().toLowerCase();
    if (!normalizedEmail || !normalizedEmail.includes('@')) {
      return { success: false, message: 'يرجى إدخال بريد إلكتروني صالح' };
    }

    const rawPass = String(payload.password || '').trim();
    if (rawPass && rawPass.length < 4) {
      return { success: false, message: 'يجب ألا تقل كلمة المرور عن 4 أحرف' };
    }

    const docId = await getAccountDocIdClient(normalizedEmail);
    const existing = await getDoc(doc(db, 'storeAccounts', docId));
    if (existing.exists()) {
      return { success: false, message: 'هذا البريد مسجل بالفعل في المتجر' };
    }

    let resolvedUid = normalizedEmail === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : `u_${docId.slice(4)}`;
    try {
      const q = query(collection(db, 'users'), where('email', '==', normalizedEmail));
      const uSnap = await getDocs(q);
      if (!uSnap.empty) {
        resolvedUid = normalizedEmail === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : uSnap.docs[0].id;
      }
    } catch {
      // ignore
    }

    const password = rawPass || `MH-${Math.floor(100000 + Math.random() * 900000)}`;
    const nowIso = new Date().toISOString();
    const account: DirectStoreAccount = {
      uid: resolvedUid,
      email: normalizedEmail,
      name: (String(payload.name || '').trim() || 'مستخدم جديد').slice(0, 100),
      phone: String(payload.phone || '').trim().slice(0, 50),
      password: password.slice(0, 100),
      passwordHash: await hashPasswordClient(password),
      role: normalizedEmail === MASTER_ADMIN_EMAIL ? 'admin' : (payload.role || 'user'),
      status: 'active',
      pointsBalance: 0,
      agreedToDisclaimer: true,
      createdAt: nowIso,
      lastLoginAt: nowIso
    };

    await saveAccountToFirestore(account);
    await ensureStoreProfileDoc(account);
    return { success: true, message: 'تم إنشاء الحساب بنجاح', account };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'فشل إنشاء الحساب في قاعدة البيانات'
    };
  }
}

export async function directAdminUpdateAccount(payload: {
  id?: string;
  email?: string;
  password?: string;
  role?: 'admin' | 'store' | 'user' | 'delivery';
  name?: string;
  phone?: string;
  status?: 'active' | 'suspended';
}) {
  try {
    const targetEmail = String(payload.email || '').trim().toLowerCase();
    const targetId = String(payload.id || '').trim();
    let account = targetEmail ? (await getAccountFromFirestore(targetEmail)).account : null;

    if (!account && targetId) {
      const snap = await getDocs(collection(db, 'storeAccounts'));
      snap.forEach((d) => {
        const a = d.data() as DirectStoreAccount;
        if (a.uid === targetId) account = a;
      });
    }

    if (!account && targetId) {
      const uSnap = await getDoc(doc(db, 'users', targetId));
      if (uSnap.exists()) {
        const u = uSnap.data() || {};
        const uEmail = String(u.email || targetEmail || '').trim().toLowerCase();
        if (uEmail) {
          account = {
            uid: uEmail === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : targetId,
            email: uEmail,
            name: String(u.name || uEmail.split('@')[0] || 'مستخدم').slice(0, 100),
            phone: String(u.phone || '').slice(0, 50),
            photoURL: String(u.photoURL || ''),
            password: '',
            passwordHash: '',
            role: uEmail === MASTER_ADMIN_EMAIL ? 'admin' : ((u.role as any) || 'user'),
            status: 'active',
            pointsBalance: Number(u.pointsBalance || 0),
            agreedToDisclaimer: true,
            createdAt: String(u.createdAt || new Date().toISOString()),
            lastLoginAt: new Date().toISOString()
          };
        }
      }
    }

    if (!account && targetEmail) {
      const docId = await getAccountDocIdClient(targetEmail);
      const nowIso = new Date().toISOString();
      account = {
        uid: targetId || (targetEmail === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : `u_${docId.slice(4)}`),
        email: targetEmail,
        name: (String(payload.name || '').trim() || targetEmail.split('@')[0] || 'مستخدم').slice(0, 100),
        phone: String(payload.phone || '').trim().slice(0, 50),
        password: '',
        passwordHash: '',
        role: targetEmail === MASTER_ADMIN_EMAIL ? 'admin' : (payload.role || 'user'),
        status: payload.status || 'active',
        pointsBalance: 0,
        agreedToDisclaimer: true,
        createdAt: nowIso,
        lastLoginAt: nowIso
      };
    }

    if (!account) {
      return { success: false, message: 'لم يتم العثور على الحساب' };
    }

    if (payload.password) {
      const trimmed = String(payload.password).trim();
      if (trimmed.length < 4) {
        return { success: false, message: 'يجب ألا تقل كلمة المرور الجديدة عن 4 أحرف' };
      }
      account.password = trimmed.slice(0, 100);
      account.passwordHash = await hashPasswordClient(trimmed);
    }
    if (payload.role) {
      account.role = account.email === MASTER_ADMIN_EMAIL ? 'admin' : payload.role;
    }
    if (payload.name && payload.name.trim()) account.name = payload.name.trim().slice(0, 100);
    if (payload.phone !== undefined) account.phone = String(payload.phone).trim().slice(0, 50);
    if (payload.status) account.status = payload.status;

    await saveAccountToFirestore(account);
    await ensureStoreProfileDoc(account);
    return { success: true, message: 'تم تحديث بيانات الحساب والرتبة بنجاح', account };
  } catch (err: any) {
    return {
      success: false,
      message: err?.message || 'فشل تحديث بيانات الحساب في قاعدة البيانات'
    };
  }
}

export async function directAdminDeleteAccount(email?: string, uid?: string) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const targetUid = String(uid || '').trim();
  if (targetUid === MASTER_ADMIN_UID || normalizedEmail === MASTER_ADMIN_EMAIL) {
    return { success: false, message: 'لا يمكن حذف حساب المدير العام الرئيسي للمتجر' };
  }
  if (normalizedEmail) {
    const docId = await getAccountDocIdClient(normalizedEmail);
    await deleteDoc(doc(db, 'storeAccounts', docId)).catch(() => {});
  }
  if (targetUid) {
    await deleteDoc(doc(db, 'users', targetUid)).catch(() => {});
  }
  return { success: true, message: 'تم حذف الحساب نهائياً بنجاح' };
}
