import { createHmac, timingSafeEqual } from "node:crypto";

// Token verification helper only.
//
// Signup / login / logout / password-reset / account-delete were decommissioned:
// the portfolio is now protected by the passcode gate (see routes/gate.ts), so
// no account system exists and no new tokens are ever issued.
//
// readToken() is kept because a few owner-only route modules (admin, contact,
// guestbook edits, gallery-lock, ratings, quiz, qa, user-shers, diag) still
// import it to gate privileged actions. It fails closed: with AUTH_SECRET unset
// it always returns null, so nothing can be forged from this public repo.

const SECRET = process.env.AUTH_SECRET || "";

export type TokenPayload = { email: string; name: string; exp: number };

const sig = (body: string) =>
  SECRET ? createHmac("sha256", SECRET).update(body).digest("base64url") : "";

export function readToken(token: string): TokenPayload | null {
  if (!SECRET) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const expected = sig(parts[0]);
  const got = parts[1];
  if (got.length !== expected.length || !timingSafeEqual(Buffer.from(got), Buffer.from(expected))) return null;
  try {
    const p: TokenPayload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    if (!p.email || typeof p.exp !== "number" || p.exp < Date.now()) return null;
    return p;
  } catch {
    return null;
  }
}

export const description = "Token verification helper (account auth decommissioned)";
