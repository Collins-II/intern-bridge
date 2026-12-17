import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";
import { CompanyModel, LoginAttempt, Session, User, connectDB } from "./db";
import { effectivePlan, type Plan } from "./plans";

const COOKIE = "ir_session";
const TTL_MS = 1000 * 60 * 60 * 24 * 7;

export interface Company {
  id: number;
  userId: number;
  email: string;
  emailVerifiedAt: Date | null;
  name: string;
  industry: string;
  website: string | null;
  size: string | null;
  country: string | null;
  description: string | null;
  verificationStatus: string;
  authorityVerified: boolean;
  tpin: string;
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
  await connectDB();
  await Session.create({ token_hash: sha(token), user_id: userId, expires_at: expires });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await connectDB();
    await Session.deleteOne({ token_hash: sha(token) });
  }
  jar.delete(COOKIE);
}

export async function getCompany(): Promise<Company | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  await connectDB();
  const session = await Session.findOne({ token_hash: sha(token), expires_at: { $gt: new Date() } }).lean();
  if (!session) return null;
  const [r, user] = await Promise.all([
    CompanyModel.findOne({ user_id: session.user_id }).lean(),
    User.findOne({ id: session.user_id }).lean(),
  ]);
  if (!r || !user || r.suspended) return null;
  return {
    id: r.id, userId: r.user_id, email: user.email, name: r.name ?? "",
    emailVerifiedAt: user.email_verified_at ?? null,
    industry: r.industry ?? "", website: r.website ?? null, size: r.size ?? null,
    country: r.country ?? null, description: r.description ?? null,
    verificationStatus: r.verification_status ?? "not_submitted",
    authorityVerified: !!r.authority_verified_at,
    tpin: r.tpin ?? "",
    planId: r.plan, renewsAt: r.plan_renews_at ?? null,
    plan: effectivePlan(r.plan, r.plan_renews_at ?? null),
  };
}

export async function requireAccount(): Promise<Company> {
  const c = await getCompany();
  if (!c) redirect("/login");
  return c;
}

export async function requireCompany(): Promise<Company> {
  const c = await requireAccount();
  if (!c.emailVerifiedAt) redirect("/dashboard/settings?email=required");
  if (c.verificationStatus !== "approved" || !c.authorityVerified) redirect("/dashboard/settings");
  return c;
}

export async function loginAllowed(key: string): Promise<boolean> {
  await connectDB();
  const now = new Date();
  const attempt = await LoginAttempt.findOneAndUpdate(
    { _id: sha(key) },
    [{ $set: {
      count: { $cond: [{ $gt: ["$expires_at", now] }, { $add: ["$count", 1] }, 1] },
      expires_at: { $cond: [{ $gt: ["$expires_at", now] }, "$expires_at", new Date(now.getTime() + 15 * 60 * 1000)] },
    } }],
    { upsert: true, new: true, updatePipeline: true },
  ).lean();
  return !!attempt && (attempt.count ?? 0) <= 5;
}

export async function recordLogin(key: string, ok: boolean) {
  if (ok) await LoginAttempt.deleteOne({ _id: sha(key) });
}
