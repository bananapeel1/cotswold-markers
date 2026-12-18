/**
 * Minimal stand-in for `firebase-admin/auth`, over Google's REST APIs and the
 * `jose` JWT library so it runs in Worker runtimes. Mirrors firebase-admin's
 * checks (issuer, audience, signature, sub, auth_time, revocation).
 */
import { createRemoteJWKSet, decodeProtectedHeader, importX509, jwtVerify, type JWTPayload } from "jose";
import { getApp, getProjectId, googleFetch, type App } from "./app";

const ID_TOKEN_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const SESSION_COOKIE_CERTS_URL = "https://www.googleapis.com/identitytoolkit/v3/relyingparty/publicKeys";
const IDENTITY_API = "https://identitytoolkit.googleapis.com/v1";

export interface DecodedIdToken extends JWTPayload {
  uid: string;
  sub: string;
  aud: string;
  iss: string;
  auth_time: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  firebase?: Record<string, any>;
}

export class AuthError extends Error {
  constructor(readonly code: string, message: string) {
    super(message);
    this.name = "AuthError";
  }
}

const idTokenKeys = createRemoteJWKSet(new URL(ID_TOKEN_JWKS_URL));

// Session cookies are signed with keys published as X.509 certs, not a JWKS
let sessionCerts: { keys: Record<string, string>; expiresAt: number } | null = null;
async function sessionCookieKey(kid: string | undefined) {
  if (!sessionCerts || Date.now() > sessionCerts.expiresAt || (kid && !sessionCerts.keys[kid])) {
    const res = await fetch(SESSION_COOKIE_CERTS_URL);
    if (!res.ok) throw new AuthError("auth/internal-error", `Could not fetch session cookie keys: ${res.status}`);
    const maxAge = Number(/max-age=(\d+)/.exec(res.headers.get("cache-control") ?? "")?.[1] ?? 3600);
    sessionCerts = { keys: await res.json(), expiresAt: Date.now() + maxAge * 1000 };
  }
  const pem = kid ? sessionCerts.keys[kid] : undefined;
  if (!pem) throw new AuthError("auth/argument-error", "Session cookie has an unknown key ID");
  return importX509(pem, "RS256");
}

export class Auth {
  private readonly projectId: string;

  constructor(readonly app: App) {
    this.projectId = getProjectId(app);
  }

  async verifyIdToken(idToken: string, checkRevoked = false): Promise<DecodedIdToken> {
    const decoded = await this.verify(idToken, idTokenKeys, "https://securetoken.google.com/", "ID token");
    if (checkRevoked) await this.checkNotRevoked(decoded);
    return decoded;
  }

  async verifySessionCookie(sessionCookie: string, checkRevoked = false): Promise<DecodedIdToken> {
    const decoded = await this.verify(
      sessionCookie,
      (header: { kid?: string }) => sessionCookieKey(header.kid),
      "https://session.firebase.google.com/",
      "session cookie"
    );
    if (checkRevoked) await this.checkNotRevoked(decoded);
    return decoded;
  }

  async createSessionCookie(idToken: string, options: { expiresIn: number }): Promise<string> {
    const res = await googleFetch(this.app, `${IDENTITY_API}/projects/${this.projectId}:createSessionCookie`, {
      method: "POST",
      body: JSON.stringify({ idToken, validDuration: String(Math.floor(options.expiresIn / 1000)) }),
    });
    const body = (await res.json()) as { sessionCookie: string };
    return body.sessionCookie;
  }

  async updateUser(uid: string, properties: { displayName?: string | null }): Promise<void> {
    const body: Record<string, unknown> = { localId: uid };
    if (properties.displayName === null) body.deleteAttribute = ["DISPLAY_NAME"];
    else if (properties.displayName !== undefined) body.displayName = properties.displayName;
    await googleFetch(this.app, `${IDENTITY_API}/projects/${this.projectId}/accounts:update`, {
      method: "POST",
      body: JSON.stringify(body),
    });
  }

  async deleteUser(uid: string): Promise<void> {
    await googleFetch(this.app, `${IDENTITY_API}/projects/${this.projectId}/accounts:delete`, {
      method: "POST",
      body: JSON.stringify({ localId: uid }),
    });
  }

  private async verify(
    token: string,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    key: any,
    issuerPrefix: string,
    what: string
  ): Promise<DecodedIdToken> {
    if (typeof token !== "string" || !token) throw new AuthError("auth/argument-error", `No ${what} provided`);
    try {
      decodeProtectedHeader(token);
    } catch {
      throw new AuthError("auth/argument-error", `Malformed ${what}`);
    }
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, key, {
        algorithms: ["RS256"],
        issuer: `${issuerPrefix}${this.projectId}`,
        audience: this.projectId,
      }));
    } catch (e) {
      throw new AuthError("auth/argument-error", `Invalid ${what}: ${(e as Error).message}`);
    }
    if (typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128) {
      throw new AuthError("auth/argument-error", `${what} has an invalid "sub" claim`);
    }
    const authTime = (payload as { auth_time?: number }).auth_time;
    if (typeof authTime !== "number" || authTime > Math.floor(Date.now() / 1000) + 300) {
      throw new AuthError("auth/argument-error", `${what} has an invalid "auth_time" claim`);
    }
    return { ...(payload as DecodedIdToken), uid: payload.sub };
  }

  /** firebase-admin's checkRevoked: user must exist, be enabled, and not have revoked tokens since auth_time. */
  private async checkNotRevoked(decoded: DecodedIdToken) {
    const res = await googleFetch(this.app, `${IDENTITY_API}/projects/${this.projectId}/accounts:lookup`, {
      method: "POST",
      body: JSON.stringify({ localId: [decoded.uid] }),
    });
    const body = (await res.json()) as { users?: Array<{ disabled?: boolean; validSince?: string }> };
    const user = body.users?.[0];
    if (!user) throw new AuthError("auth/user-not-found", "No user record for this token");
    if (user.disabled) throw new AuthError("auth/user-disabled", "The user account has been disabled");
    if (user.validSince && decoded.auth_time < Number(user.validSince)) {
      throw new AuthError("auth/id-token-revoked", "The token has been revoked");
    }
  }
}

const clients = new WeakMap<App, Auth>();

export function getAuth(app: App = getApp()): Auth {
  let auth = clients.get(app);
  if (!auth) {
    auth = new Auth(app);
    clients.set(app, auth);
  }
  return auth;
}
