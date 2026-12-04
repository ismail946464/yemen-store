import fs from "fs";
import path from "path";
import crypto from "crypto";
import { initializeApp, getApps, getApp } from "firebase/app";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  deleteDoc,
  collection,
  getDocs,
  query,
  where,
  type Firestore
} from "firebase/firestore";
import { sanitizeDatabaseId } from "./firebaseAdmin.js";

export interface StoreAccount {
  uid: string;
  email: string;
  name: string;
  phone?: string;
  photoURL?: string;
  password: string;
  passwordHash?: string;
  role: "admin" | "store" | "user" | "delivery";
  status: "active" | "suspended";
  pointsBalance: number;
  agreedToDisclaimer: boolean;
  createdAt: string;
  lastLoginAt: string;
}

// In-memory cache for instant lookups & dev resilience
const memoryAccountsStore = new Map<string, StoreAccount>();

// Auto-seed master admin account
const MASTER_ADMIN_EMAIL = "1ismaai0lll@gmail.com";
const MASTER_ADMIN_DEFAULT_PASS = "Admin@Yemen2026";
export const MASTER_ADMIN_UID = "MQAwCYqFztd2PZbV1fRMxKRqoYX2";

export function getAccountDocId(email: string): string {
  const hash = crypto
    .createHash("sha256")
    .update(email.trim().toLowerCase())
    .digest("hex")
    .slice(0, 24);
  return `acc_${hash}`;
}

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password.trim()).digest("hex");
}

interface AppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

let cachedConfig: AppletConfig | null = null;

function getAppletConfig(): AppletConfig | null {
  if (cachedConfig) return cachedConfig;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      cachedConfig = JSON.parse(fs.readFileSync(configPath, "utf-8"));
      return cachedConfig;
    }
  } catch {
    // ignore
  }
  return null;
}

let serverFirestoreDb: Firestore | null = null;

export function getServerFirestore(): Firestore | null {
  if (serverFirestoreDb) return serverFirestoreDb;
  const cfg = getAppletConfig();
  if (!cfg?.apiKey || !cfg?.projectId) return null;
  try {
    const app = getApps().length > 0 ? getApp() : initializeApp(cfg);
    const dbId = sanitizeDatabaseId(cfg.firestoreDatabaseId || process.env.FIRESTORE_DATABASE_ID);
    serverFirestoreDb = getFirestore(app, dbId);
    return serverFirestoreDb;
  } catch (err: any) {
    console.warn("Server firestore init notice:", err?.message);
    return null;
  }
}

export function hasServiceAccount(): boolean {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
    process.env.FIREBASE_PRIVATE_KEY
  );
}

function getRestDocUrl(docId: string): string | null {
  const cfg = getAppletConfig();
  if (!cfg?.apiKey || !cfg?.projectId) return null;
  const dbId = sanitizeDatabaseId(cfg.firestoreDatabaseId || process.env.FIRESTORE_DATABASE_ID);
  return `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${dbId}/documents/storeAccounts/${docId}?key=${cfg.apiKey}`;
}

let masterSyncedFromDb = false;

// Ensure master admin is pre-populated
export function seedMasterAdmin(): StoreAccount {
  const existing = memoryAccountsStore.get(MASTER_ADMIN_EMAIL);
  if (existing) {
    existing.uid = MASTER_ADMIN_UID;
    existing.role = "admin";
    return existing;
  }

  const adminAccount: StoreAccount = {
    uid: MASTER_ADMIN_UID,
    email: MASTER_ADMIN_EMAIL,
    name: "Ismail Ali",
    phone: "",
    password: MASTER_ADMIN_DEFAULT_PASS,
    passwordHash: hashPassword(MASTER_ADMIN_DEFAULT_PASS),
    role: "admin",
    status: "active",
    pointsBalance: 10000,
    agreedToDisclaimer: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    lastLoginAt: new Date().toISOString()
  };
  memoryAccountsStore.set(MASTER_ADMIN_EMAIL, adminAccount);
  return adminAccount;
}

// Initialize seed
seedMasterAdmin();

export async function getAccountByEmail(email: string, skipCache = false): Promise<StoreAccount | null> {
  const normalizedEmail = email.trim().toLowerCase();
  const docId = getAccountDocId(normalizedEmail);

  // 1. In-memory check (skip cache when fresh role/password lookup is requested or master admin isn't synced yet)
  if (!skipCache && memoryAccountsStore.has(normalizedEmail) && (normalizedEmail !== MASTER_ADMIN_EMAIL || masterSyncedFromDb)) {
    const cached = memoryAccountsStore.get(normalizedEmail)!;
    if (normalizedEmail === MASTER_ADMIN_EMAIL) {
      cached.uid = MASTER_ADMIN_UID;
      cached.role = "admin";
    }
    return cached;
  }

  // 2. Direct Server Firestore check
  const db = getServerFirestore();
  if (db) {
    try {
      const snap = await getDoc(doc(db, "storeAccounts", docId));
      if (snap.exists()) {
        const acc = snap.data() as StoreAccount;
        if (normalizedEmail === MASTER_ADMIN_EMAIL) {
          acc.uid = MASTER_ADMIN_UID;
          acc.role = "admin";
          masterSyncedFromDb = true;
        } else if (acc.role !== "admin" && acc.uid) {
          // Ensure role stays synced if user was promoted in users collection
          try {
            const uSnap = await getDoc(doc(db, "users", acc.uid));
            if (uSnap.exists() && uSnap.data()?.role) {
              acc.role = uSnap.data().role;
            }
          } catch {
            // ignore
          }
        }
        memoryAccountsStore.set(normalizedEmail, acc);
        return acc;
      }

      // Also check users collection to preserve profile modifications
      const targetUid = normalizedEmail === MASTER_ADMIN_EMAIL ? MASTER_ADMIN_UID : `u_${docId.slice(4)}`;
      let userSnap = await getDoc(doc(db, "users", targetUid));
      let foundUid = targetUid;

      if (!userSnap.exists()) {
        const q = query(collection(db, "users"), where("email", "==", normalizedEmail));
        const qSnap = await getDocs(q);
        if (!qSnap.empty) {
          userSnap = qSnap.docs[0];
          foundUid = userSnap.id;
        }
      }

      if (userSnap.exists()) {
        const u = userSnap.data();
        const isMaster = normalizedEmail === MASTER_ADMIN_EMAIL;
        const acc: StoreAccount = {
          uid: foundUid,
          email: normalizedEmail,
          name: String(u.name || "مستخدم").slice(0, 100),
          phone: String(u.phone || "").slice(0, 50),
          photoURL: String(u.photoURL || ""),
          password: isMaster ? MASTER_ADMIN_DEFAULT_PASS : "",
          passwordHash: isMaster ? hashPassword(MASTER_ADMIN_DEFAULT_PASS) : "",
          role: isMaster ? "admin" : (u.role || "user"),
          status: "active",
          pointsBalance: Number(u.pointsBalance || 0),
          agreedToDisclaimer: true,
          createdAt: u.createdAt || new Date().toISOString(),
          lastLoginAt: new Date().toISOString()
        };
        memoryAccountsStore.set(normalizedEmail, acc);
        return acc;
      }
    } catch (err: any) {
      console.warn("Direct firestore account get notice:", err?.message);
    }
  }

  // If master admin and not found yet in Firestore, guarantee existence
  if (normalizedEmail === MASTER_ADMIN_EMAIL) {
    return seedMasterAdmin();
  }

  // 3. REST API check fallback
  const url = getRestDocUrl(docId);
  if (url) {
    try {
      const res = await fetch(url);
      if (res.status === 200) {
        const json = await res.json();
        const f = json?.fields;
        if (f) {
          const acc: StoreAccount = {
            uid: f.uid?.stringValue || `u_${docId.slice(4)}`,
            email: f.email?.stringValue || normalizedEmail,
            name: f.name?.stringValue || "مستخدم",
            phone: f.phone?.stringValue || "",
            photoURL: f.photoURL?.stringValue || "",
            password: f.password?.stringValue || "",
            passwordHash: f.passwordHash?.stringValue || "",
            role: (f.role?.stringValue as any) || "user",
            status: (f.status?.stringValue as any) || "active",
            pointsBalance: Number(f.pointsBalance?.doubleValue ?? f.pointsBalance?.integerValue ?? 0),
            agreedToDisclaimer: Boolean(f.agreedToDisclaimer?.booleanValue),
            createdAt: f.createdAt?.stringValue || new Date().toISOString(),
            lastLoginAt: f.lastLoginAt?.stringValue || new Date().toISOString()
          };
          memoryAccountsStore.set(normalizedEmail, acc);
          return acc;
        }
      }
    } catch {
      // ignore
    }
  }

  return null;
}

export async function saveAccount(account: StoreAccount): Promise<boolean> {
  const normalizedEmail = account.email.trim().toLowerCase();
  const docId = getAccountDocId(normalizedEmail);

  if (normalizedEmail === MASTER_ADMIN_EMAIL) {
    account.uid = MASTER_ADMIN_UID;
    account.role = "admin";
    masterSyncedFromDb = true;
    if (!account.name) {
      account.name = "Ismail Ali";
    }
  }

  const sanitized: StoreAccount = {
    uid: String(account.uid || `u_${docId.slice(4)}`).trim().slice(0, 128),
    email: normalizedEmail.slice(0, 200),
    name: String(account.name || "مستخدم").trim().slice(0, 100) || "مستخدم",
    phone: String(account.phone || "").trim().slice(0, 50),
    photoURL: String(account.photoURL || ""),
    password: String(account.password || "").slice(0, 100),
    passwordHash: account.passwordHash || (account.password ? hashPassword(account.password) : ""),
    role: account.role || "user",
    status: account.status || "active",
    pointsBalance: Number(account.pointsBalance || 0),
    agreedToDisclaimer: Boolean(account.agreedToDisclaimer),
    createdAt: account.createdAt || new Date().toISOString(),
    lastLoginAt: account.lastLoginAt || new Date().toISOString()
  };

  // Update in memory
  memoryAccountsStore.set(normalizedEmail, sanitized);

  let persisted = false;
  let lastError: any = null;

  // 1. Direct Server Firestore Client SDK
  const db = getServerFirestore();
  if (db) {
    try {
      await setDoc(doc(db, "storeAccounts", docId), sanitized, { merge: true });
      // Sync to users collection so existing app queries keep working
      await setDoc(doc(db, "users", sanitized.uid), {
        name: sanitized.name,
        email: sanitized.email,
        phone: sanitized.phone || "",
        photoURL: sanitized.photoURL || "",
        role: sanitized.role,
        pointsBalance: sanitized.pointsBalance || 0,
        agreedToDisclaimer: Boolean(sanitized.agreedToDisclaimer),
        createdAt: sanitized.createdAt,
        lastSeen: sanitized.lastLoginAt,
        isOnline: true
      }, { merge: true });
      persisted = true;
      return true;
    } catch (err: any) {
      lastError = err;
      console.warn("Server Firestore save notice:", err?.message);
    }
  }

  // 2. REST API fallback
  const url = getRestDocUrl(docId);
  if (url) {
    try {
      const fields: Record<string, any> = {
        uid: { stringValue: sanitized.uid },
        email: { stringValue: sanitized.email },
        name: { stringValue: sanitized.name },
        phone: { stringValue: sanitized.phone || "" },
        photoURL: { stringValue: sanitized.photoURL || "" },
        password: { stringValue: sanitized.password },
        passwordHash: { stringValue: sanitized.passwordHash || "" },
        role: { stringValue: sanitized.role },
        status: { stringValue: sanitized.status },
        pointsBalance: { doubleValue: Number(sanitized.pointsBalance || 0) },
        agreedToDisclaimer: { booleanValue: Boolean(sanitized.agreedToDisclaimer) },
        createdAt: { stringValue: sanitized.createdAt },
        lastLoginAt: { stringValue: sanitized.lastLoginAt }
      };

      const res = await fetch(url, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fields })
      });
      if (res.ok) {
        persisted = true;
        return true;
      }
      lastError = new Error(`REST save failed with status ${res.status}`);
    } catch (err: any) {
      lastError = err;
    }
  }

  if (!persisted && lastError) {
    throw lastError;
  }

  return persisted;
}

export async function getAllAccounts(): Promise<StoreAccount[]> {
  seedMasterAdmin();
  const accountsMap = new Map<string, StoreAccount>();

  // Load from memory first
  memoryAccountsStore.forEach((acc, email) => {
    accountsMap.set(email, acc);
  });

  // Direct Server Firestore list (storeAccounts + users)
  const db = getServerFirestore();
  if (db) {
    try {
      const snap = await getDocs(collection(db, "storeAccounts"));
      snap.forEach((d) => {
        const acc = d.data() as StoreAccount;
        if (acc?.email) {
          const em = acc.email.toLowerCase();
          if (em === MASTER_ADMIN_EMAIL) {
            masterSyncedFromDb = true;
          }
          accountsMap.set(em, acc);
          memoryAccountsStore.set(em, acc);
        }
      });
    } catch (err: any) {
      console.warn("Server firestore list notice:", err?.message);
    }

    try {
      const uSnap = await getDocs(collection(db, "users"));
      uSnap.forEach((d) => {
        const u = d.data() as any;
        const em = String(u?.email || "").trim().toLowerCase();
        if (!em || !em.includes("@")) return;
        const existing = accountsMap.get(em);
        if (existing) {
          if (u.role && em !== MASTER_ADMIN_EMAIL) {
            existing.role = u.role;
          }
          return;
        }
        const isMaster = em === MASTER_ADMIN_EMAIL;
        const mergedAcc: StoreAccount = {
          uid: isMaster ? MASTER_ADMIN_UID : d.id,
          email: em,
          name: String(u.name || em.split("@")[0] || "مستخدم").slice(0, 100),
          phone: String(u.phone || "").slice(0, 50),
          photoURL: String(u.photoURL || ""),
          password: isMaster ? MASTER_ADMIN_DEFAULT_PASS : "",
          passwordHash: isMaster ? hashPassword(MASTER_ADMIN_DEFAULT_PASS) : "",
          role: isMaster ? "admin" : ((u.role as any) || "user"),
          status: "active",
          pointsBalance: Number(u.pointsBalance || 0),
          agreedToDisclaimer: Boolean(u.agreedToDisclaimer ?? true),
          createdAt: u.createdAt || new Date().toISOString(),
          lastLoginAt: u.lastSeen || new Date().toISOString()
        };
        accountsMap.set(em, mergedAcc);
      });
    } catch (err: any) {
      console.warn("Server users list notice:", err?.message);
    }
  }

  return Array.from(accountsMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function deleteAccountRecord(identifier: string): Promise<boolean> {
  const normalized = identifier.trim().toLowerCase();
  if (normalized === MASTER_ADMIN_UID) {
    return false; // Cannot delete primary master admin UID
  }

  let targetEmail = "";
  let targetUid = "";

  if (normalized.includes("@")) {
    targetEmail = normalized;
    if (targetEmail === MASTER_ADMIN_EMAIL) {
      return false; // Cannot delete master email globally
    }
    const existing = await getAccountByEmail(normalized);
    if (existing) targetUid = existing.uid;
  } else {
    targetUid = identifier.trim();
    if (targetUid === MASTER_ADMIN_UID) {
      return false;
    }
    for (const [em, acc] of memoryAccountsStore.entries()) {
      if (acc.uid === targetUid) {
        targetEmail = em;
        break;
      }
    }
  }

  const docId = targetEmail ? getAccountDocId(targetEmail) : "";
  if (targetEmail && targetEmail !== MASTER_ADMIN_EMAIL) {
    memoryAccountsStore.delete(targetEmail);
  }

  // 1. Delete from Firestore via direct Server Firestore Client SDK
  const db = getServerFirestore();
  if (db) {
    try {
      if (docId && targetEmail !== MASTER_ADMIN_EMAIL) {
        await deleteDoc(doc(db, "storeAccounts", docId));
      }
      if (targetUid && targetUid !== MASTER_ADMIN_UID) {
        await deleteDoc(doc(db, "users", targetUid));
      }
      // Also delete any matching document in users by email if not master admin
      if (targetEmail && targetEmail !== MASTER_ADMIN_EMAIL) {
        const qUsers = query(collection(db, "users"), where("email", "==", targetEmail));
        const uSnap = await getDocs(qUsers);
        for (const uDoc of uSnap.docs) {
          if (uDoc.id !== MASTER_ADMIN_UID) {
            await deleteDoc(doc(db, "users", uDoc.id));
          }
        }
      }
    } catch (err: any) {
      console.warn("Delete account notice:", err.message);
    }
  }

  return true;
}
