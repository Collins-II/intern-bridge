import "server-only";
import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { CompanyEmailVerificationToken, CompanyModel, User, connectDB } from "./db";

function emailConfiguration() {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;
  const rawOrigin = process.env.APP_ORIGIN;
  if (!key || !from || !rawOrigin) {
    throw new Error("Employer email verification is not configured. Contact the site operator.");
  }
  let origin: URL;
  try {
    origin = new URL(rawOrigin);
  } catch {
    throw new Error("The employer verification-link origin is invalid.");
  }
  const localHttp = process.env.NODE_ENV !== "production" && origin.protocol === "http:" &&
    ["localhost", "127.0.0.1"].includes(origin.hostname);
  if (origin.username || origin.password || origin.pathname !== "/" || origin.search || origin.hash ||
    (origin.protocol !== "https:" && !localHttp)) {
    throw new Error("The employer verification-link origin must be an HTTPS origin.");
  }
  return { key, from, origin: origin.origin };
}

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function issueCompanyEmailVerification(userId: number, email: string) {
  const { key, from, origin } = emailConfiguration();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashToken(token);
  await CompanyEmailVerificationToken.deleteMany({ user_id: userId });
  await CompanyEmailVerificationToken.create({
    token_hash: tokenHash,
    user_id: userId,
    email,
    expires_at: new Date(Date.now() + 24 * 60 * 60_000),
  });
  const link = `${origin}/verify-email?${new URLSearchParams({ token })}`;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email],
        subject: "Verify your InternBridge work email",
        text: `Verify your email address to continue setting up your InternBridge company account:\n\n${link}\n\nIf you did not create this account, you can ignore this email.`,
      }),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    if (!response.ok) throw new Error(`Email delivery failed (HTTP ${response.status}).`);
  } catch (error) {
    await CompanyEmailVerificationToken.deleteOne({ token_hash: tokenHash });
    if (error instanceof Error && error.name === "TimeoutError") {
      throw new Error("Email delivery timed out. Try again later.");
    }
    throw error instanceof Error ? error : new Error("Email delivery could not be reached.");
  }
}

export async function verifyCompanyEmail(token: string): Promise<boolean> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
  await connectDB();
  const session = await mongoose.startSession();
  try {
    let verified = false;
    await session.withTransaction(async () => {
      const emailToken = await CompanyEmailVerificationToken.findOneAndDelete({
        token_hash: hashToken(token),
        expires_at: { $gt: new Date() },
      }, { session }).lean();
      if (!emailToken) return;
      const verifiedAt = new Date();
      const user = await User.updateOne(
        { id: emailToken.user_id, email: emailToken.email },
        { $set: { email_verified_at: verifiedAt } },
        { session },
      );
      const company = await CompanyModel.updateOne(
        { user_id: emailToken.user_id },
        { $set: { email_verified_at: verifiedAt } },
        { session },
      );
      if (!user.matchedCount || !company.matchedCount) {
        throw new Error("The company account associated with this link no longer exists.");
      }
      verified = true;
    });
    return verified;
  } finally {
    await session.endSession();
  }
}
