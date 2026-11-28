import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { q, q1 } from "./db";

export const SESSION_COOKIE = "eduverse_session";
const SESSION_DAYS = 14;

export type Role = "student" | "instructor" | "institution_admin" | "super_admin";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: Role;
  status: string;
  email_verified: number;
  avatar_url: string | null;
  headline: string | null;
  bio: string | null;
  plan_id: string | null;
  institution_id: string | null;
  created_at: string;
};

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 11);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function sha256(value: string): string {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export async function createSession(userId: string, meta: { userAgent?: string | null; ip?: string | null } = {}): Promise<string> {
  const token = randomToken(32);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400_000).toISOString();
  await q(
    "INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at, user_agent, ip_hash) VALUES (?,?,?,?,?,?,?)",
    [crypto.randomUUID(), userId, sha256(token), expires, new Date().toISOString(), meta.userAgent ?? null, meta.ip ? sha256(meta.ip) : null]
  );
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: new Date(expires)
  });
  return token;
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await q("DELETE FROM sessions WHERE token_hash = ?", [sha256(token)]);
  }
  jar.delete(SESSION_COOKIE);
}

export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const row = await q1<SessionUser & { expires_at: string }>(
    `SELECT u.id, u.email, u.name, u.role, u.status, u.email_verified, u.avatar_url, u.headline, u.bio,
            u.plan_id, u.institution_id, u.created_at, s.expires_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ?`,
    [sha256(token)]
  );
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await q("DELETE FROM sessions WHERE token_hash = ?", [sha256(token)]);
    return null;
  }
  if (row.status !== "active") return null;
  return row;
});

export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/dashboard?error=forbidden");
  return user;
}

export function homeFor(role: Role | string): string {
  if (role === "super_admin" || role === "institution_admin") return "/admin";
  if (role === "instructor") return "/instructor";
  return "/dashboard";
}

export function isStaff(role: Role | string): boolean {
  return role === "super_admin" || role === "institution_admin";
}
