import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { db } from "./db";
import { effectivePlan, type Plan } from "./plans";

const COOKIE = "ir_session";
const TTL_MS = 1000 * 60 * 60 * 24 * 7;

export interface Company {
  id: number;
  userId: number;
  email: string;
  name: string;
  industry: string;
  website: string | null;
  size: string | null;
  country: string | null;
  description: string | null;
  planId: string;
  renewsAt: string | null;
  plan: Plan;
}

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  return `${salt.toString("hex")}:${scryptSync(pw, salt, 64).toString("hex")}`;
}

export function verifyPassword(pw: string, stored: string): boolean {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(pw, Buffer.from(salt, "hex"), 64);
  return a.length === b.length && timingSafeEqual(a, b);
}

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

export async function createSession(userId: number) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + TTL_MS);
  db().prepare("DELETE FROM sessions WHERE expires_at < ?").run(new Date().toISOString());
  db().prepare("INSERT INTO sessions (token_hash,user_id,expires_at) VALUES (?,?,?)")
    .run(sha(token), userId, expires.toISOString());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) db().prepare("DELETE FROM sessions WHERE token_hash = ?").run(sha(token));
  jar.delete(COOKIE);
}

export async function getCompany(): Promise<Company | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const r = db().prepare(
    `SELECT c.*, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     JOIN companies c ON c.user_id = u.id WHERE s.token_hash = ? AND s.expires_at > ?`,
  ).get(sha(token), new Date().toISOString()) as Record<string, string | number | null> | undefined;
  if (!r) return null;
  return {
    id: r.id as number, userId: r.user_id as number, email: r.email as string, name: r.name as string,
    industry: r.industry as string, website: r.website as string | null, size: r.size as string | null,
    country: r.country as string | null, description: r.description as string | null,
    planId: r.plan as string, renewsAt: r.plan_renews_at as string | null,
    plan: effectivePlan(r.plan as string, r.plan_renews_at as string | null),
  };
}

export async function requireCompany(): Promise<Company> {
  const c = await getCompany();
  if (!c) redirect("/login");
  return c;
}

const attempts = new Map<string, { n: number; until: number }>();

export function loginAllowed(key: string): boolean {
  const a = attempts.get(key);
  return !a || a.until < Date.now() || a.n < 5;
}

export function recordLogin(key: string, ok: boolean) {
  if (ok) return void attempts.delete(key);
  const a = attempts.get(key);
  const n = a && a.until > Date.now() ? a.n + 1 : 1;
  attempts.set(key, { n, until: Date.now() + 15 * 60 * 1000 });
}
