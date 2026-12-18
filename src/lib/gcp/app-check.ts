/**
 * Minimal stand-in for `firebase-admin/app-check`: verifies App Check tokens
 * with the same rules as firebase-admin (RS256, aud includes projects/<id>,
 * issuer under firebaseappcheck.googleapis.com).
 */
import { createRemoteJWKSet, jwtVerify } from "jose";
import { getApp, getProjectId, type App } from "./app";

const JWKS = createRemoteJWKSet(new URL("https://firebaseappcheck.googleapis.com/v1/jwks"));
const ISSUER_PREFIX = "https://firebaseappcheck.googleapis.com/";

export class AppCheck {
  constructor(readonly app: App) {}

  async verifyToken(token: string): Promise<{ appId: string }> {
    const { payload } = await jwtVerify(token, JWKS, { algorithms: ["RS256"] });
    const aud = Array.isArray(payload.aud) ? payload.aud : payload.aud ? [payload.aud] : [];
    if (!aud.includes(`projects/${getProjectId(this.app)}`)) {
      throw new Error('App Check token has incorrect "aud" claim');
    }
    if (typeof payload.iss !== "string" || !payload.iss.startsWith(ISSUER_PREFIX)) {
      throw new Error('App Check token has incorrect "iss" claim');
    }
    if (typeof payload.sub !== "string" || !payload.sub) {
      throw new Error('App Check token has no "sub" claim');
    }
    return { appId: payload.sub };
  }
}

export function getAppCheck(app: App = getApp()): AppCheck {
  return new AppCheck(app);
}
