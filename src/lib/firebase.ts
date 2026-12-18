import { initializeApp, getApps, cert, type ServiceAccount } from "@/lib/gcp/app";
import { getFirestore } from "@/lib/gcp/firestore";
import { getAuth as getAdminAuthInstance } from "@/lib/gcp/auth";
import { getAppCheck as getAdminAppCheck } from "@/lib/gcp/app-check";
import { getStorage } from "@/lib/gcp/storage";

/** Default Firebase Storage bucket for uploaded content (audio, images). */
const STORAGE_BUCKET = "thecotswoldsway-2c218.firebasestorage.app";

/**
 * Parses the service-account JSON. Some env tools (dotenv, `vercel env pull`) turn
 * the private key's "\n" escapes into real line breaks, which JSON.parse
 * rejects inside a string; escape raw control characters inside strings first.
 */
export function parseServiceAccountKey(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    let out = "";
    let inString = false;
    for (let i = 0; i < raw.length; i++) {
      const ch = raw[i];
      if (inString) {
        if (ch === "\\") {
          out += ch + (raw[++i] ?? "");
          continue;
        }
        if (ch === '"') inString = false;
        else if (ch === "\n") { out += "\\n"; continue; }
        else if (ch === "\r") { out += "\\r"; continue; }
        else if (ch === "\t") { out += "\\t"; continue; }
      } else if (ch === '"') {
        inString = true;
      }
      out += ch;
    }
    return JSON.parse(out);
  }
}

function getApp() {
  if (getApps().length) return getApps()[0];

  // Option 1: Service account JSON string in env var
  const keyJson = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (keyJson) {
    const serviceAccount = parseServiceAccountKey(keyJson) as ServiceAccount;
    return initializeApp({ credential: cert(serviceAccount) });
  }

  // Option 2: GOOGLE_APPLICATION_CREDENTIALS file path (set automatically by gcloud CLI)
  // @/lib/gcp/app reads that key file lazily (local dev only)
  return initializeApp({ projectId: "thecotswoldsway-2c218" });
}

let _db: ReturnType<typeof getFirestore> | null = null;

export function getDb() {
  if (!_db) {
    const app = getApp();
    _db = getFirestore(app);
  }
  return _db;
}

export function getAdminAuth() {
  const app = getApp();
  return getAdminAuthInstance(app);
}

/** Firebase Storage bucket handle. */
export function getStorageBucket() {
  const app = getApp();
  return getStorage(app).bucket(STORAGE_BUCKET);
}

/** Returns true if Firestore credentials are configured */
export function isFirestoreAvailable(): boolean {
  return !!(
    process.env.FIREBASE_SERVICE_ACCOUNT_KEY ||
    process.env.GOOGLE_APPLICATION_CREDENTIALS
  );
}

/**
 * Verify a Firebase App Check token from the client.
 * Returns true if valid, false if invalid or App Check not configured.
 */
export async function verifyAppCheckToken(token: string | null): Promise<boolean> {
  if (!token) return false;
  if (!isFirestoreAvailable()) return true; // skip if no Firebase credentials

  try {
    const appCheck = getAdminAppCheck(getApp());
    await appCheck.verifyToken(token);
    return true;
  } catch {
    return false;
  }
}
