"use server";

import mongoose from "mongoose";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { Application, CompanyModel, OpportunityModel, Payment, Shortlist, User, connectDB, isDuplicateKey, nextId } from "@/lib/db";
import { changeApplicationStatus } from "@/lib/applications";
import { createSession, destroySession, hashPassword, loginAllowed, recordLogin, requireAccount, requireCompany, verifyPassword } from "@/lib/auth";
import { effectivePlan, PLANS, type PlanId } from "@/lib/plans";
import { APP_STATUSES, MODES, TYPES } from "@/lib/opportunities";
import { COMPENSATION, EXPERIENCE } from "@/lib/opportunity-filters";
import { tpinNumber } from "@/lib/verification";
import { countryName } from "@/lib/countries";
import { lockSharedStudent } from "@/lib/students";
import { issueCompanyEmailVerification, verifyCompanyEmail } from "@/lib/company-email";

export interface FormState { error?: string; ok?: string }
const text = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const name = text(fd, "name", 120), industry = text(fd, "industry", 80);
  const email = text(fd, "email", 200).toLowerCase(), password = String(fd.get("password") ?? "");
  const website = text(fd, "website", 200);
  const tpin = tpinNumber(fd), country = countryName(fd.get("country"));
  if (!name || !industry) return { error: "Company name and industry are required." };
  if (!country) return { error: "Select the country where your company is registered." };
  if (!tpin) return { error: "Enter a valid 10-digit TPIN." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid work email." };
  if (password.length < 10 || password.length > 128) return { error: "Password must be 10–128 characters." };
  if (password !== String(fd.get("confirm") ?? "")) return { error: "Passwords do not match." };
  if (website && !/^https?:\/\/.+\..+/.test(website)) return { error: "Website must start with http:// or https://" };
  await connectDB();
  const session = await mongoose.startSession();
  let userId: number;
  try {
    userId = await session.withTransaction(async () => {
      const uid = await nextId("users", session);
      const companyId = await nextId("companies", session);
      await User.create([{ id: uid, email, password_hash: hashPassword(password) }], { session });
      await CompanyModel.create([{ id: companyId, user_id: uid, name, industry, website: website || null,
        size: text(fd, "size", 30) || null,         country, description: null,
                tpin, verification_status: "pending", verification_revision: 1 }], { session });
      return uid;
    });
  } catch (error) {
    if (isDuplicateKey(error) && await User.exists({ email })) return { error: "An account with this email already exists." };
    throw error;
  } finally {
    await session.endSession();
  }
  await createSession(userId);
  redirect("/dashboard/settings");
}

export async function requestCompanyEmailVerification(_: FormState, _fd: FormData): Promise<FormState> {
  const c = await requireAccount();
  if (c.emailVerifiedAt) return { ok: "This work email is already verified." };
  const key = `company-email-verification:${c.userId}`;
  if (!await loginAllowed(key)) return { error: "Too many verification requests. Try again in 15 minutes." };
  try {
    await issueCompanyEmailVerification(c.userId, c.email);
  } catch (error) {
    console.error("Company email verification could not be sent:", error);
    return { error: error instanceof Error ? error.message : "Email verification could not be sent." };
  }
  return { ok: "Verification email sent. Open the link to verify your work email." };
}

export async function verifyCompanyEmailAction(_: FormState, fd: FormData): Promise<FormState> {
  const token = String(fd.get("token") ?? "");
  try {
    const verified = await verifyCompanyEmail(token);
    if (!verified) return { error: "This verification link is invalid or expired. Request a new one." };
  } catch (error) {
    console.error("Company email verification failed:", error);
    return { error: "Email verification could not be completed. Try again or contact support." };
  }
  redirect("/login?verified=1");
}

export async function submitVerification(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireAccount();
  const tpin = tpinNumber(fd);
  if (!tpin) return { error: "Enter a valid 10-digit TPIN." };
  const result = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: { $ne: "approved" } }, {
    $set: { tpin, verification_status: "pending" }, $inc: { verification_revision: 1, revision: 1 },
  });
  if (!result.matchedCount) return { error: "Unable to submit verification. Refresh the page and try again." };
  revalidatePath("/dashboard", "layout");
  return { ok: "Registration details submitted for review." };
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email", 200).toLowerCase(), password = String(fd.get("password") ?? "");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
  const key = `${ip}|${email}`;
  if (!await loginAllowed(key)) return { error: "Too many attempts. Try again in 15 minutes." };
  const u = await User.findOne({ email }).lean();
  const company = u ? await CompanyModel.findOne({ user_id: u.id }).lean() : null;
  const ok = verifyPassword(password, u?.password_hash ?? "00:00") && !!u && !!company && !company.suspended;
  await recordLogin(key, ok);
  if (!ok || !u) return { error: "Invalid email or password." };
  await createSession(u.id);
  redirect("/dashboard");
}
export async function logout() { await destroySession(); redirect("/"); }

export async function saveOpportunity(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireCompany();
  const id = Number(fd.get("id")) || 0;
  const title = text(fd, "title", 140), description = text(fd, "description", 5000);
  const type = text(fd, "type", 30), mode = text(fd, "workMode", 20), status = text(fd, "status", 10);
  const deadline = text(fd, "deadline", 10);
  const compensation = text(fd, "compensation", 20), experience = text(fd, "experience", 20);
  if (title.length < 3 || description.length < 20) return { error: "Add a title and a description (20+ characters)." };
  if (!(TYPES as readonly string[]).includes(type) || !(MODES as readonly string[]).includes(mode)) return { error: "Invalid type or work mode." };
  if ((compensation && !COMPENSATION.some((value) => value === compensation)) || (experience && !EXPERIENCE.some((value) => value === experience))) return { error: "Invalid compensation or experience level." };
  if (!["open", "draft", "closed"].includes(status)) return { error: "Invalid status." };
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { error: "Invalid deadline." };
  const skills = text(fd, "skills", 400).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20);
  const fields = { title, description, location: text(fd, "location", 120) || null, work_mode: mode, type,
    stipend: text(fd, "stipend", 60) || null, compensation: compensation || null, experience: experience || null, skills, deadline: deadline || null, status };
  const session = await mongoose.startSession();
  let error: string | undefined;
  try {
    error = await session.withTransaction(async () => {
      const company = await CompanyModel.findOneAndUpdate({ id: c.id }, { $inc: { revision: 1 } }, { session, new: true }).lean();
      if (!company || company.suspended || company.verification_status !== "approved" || !company.authority_verified_at || !company.email_verified_at) throw new Error("Company not found, suspended or not verified");
      const plan = effectivePlan(company.plan, company.plan_renews_at ?? null);
      const existing = id ? await OpportunityModel.findOne({ id, company_id: c.id }).session(session).lean() : null;
      if (id && !existing) return "Opportunity not found.";
      if (status === "open" && existing?.status !== "open") {
        if (plan.id === "none") return "An active subscription is required to publish opportunities.";
        const count = await OpportunityModel.countDocuments({ company_id: c.id, status: "open" }).session(session);
        if (plan.opportunities !== -1 && count >= plan.opportunities)
          return `Your ${plan.name} plan allows ${plan.opportunities} open opportunities. Close one or upgrade.`;
      }
      const now = new Date().toISOString();
      if (existing) await OpportunityModel.updateOne({ id, company_id: c.id }, { $set: fields, $max: { last_activity_at: now } }, { session });
      else await OpportunityModel.create([{ id: await nextId("opportunities", session), company_id: c.id, ...fields, created_at: now, last_activity_at: now }], { session });
      return undefined;
    });
  } finally { await session.endSession(); }
  if (error) return { error };
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/opportunities");
}
export async function deleteOpportunity(fd: FormData) {
  const c = await requireCompany();
  const id = Number(fd.get("id"));
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const company = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: "approved", authority_verified_at: { $type: "date" }, email_verified_at: { $type: "date" } }, { $inc: { revision: 1 } }, { session });
      if (!company.matchedCount) throw new Error("Company not found, suspended or not verified");
      const deleted = await OpportunityModel.deleteOne({ id, company_id: c.id }, { session });
      if (deleted.deletedCount) await Application.deleteMany({ opportunity_id: id }, { session });
    });
  } finally { await session.endSession(); }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/opportunities");
}
export async function setApplicationStatus(fd: FormData) {
  const c = await requireCompany();
  const status = text(fd, "status", 20);
  if (!(APP_STATUSES as readonly string[]).includes(status)) throw new Error("Invalid application status");
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const company = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: "approved", authority_verified_at: { $type: "date" }, email_verified_at: { $type: "date" } }, { $inc: { revision: 1 } }, { session });
      if (!company.matchedCount) throw new Error("Company not found, suspended or not verified");
      await changeApplicationStatus(Number(fd.get("id")), c.id, status, session);
    });
  } finally { await session.endSession(); }
  revalidatePath("/dashboard", "layout");
}
export async function toggleShortlist(fd: FormData) {
  const c = await requireCompany();
  const sid = Number(fd.get("studentId"));
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const company = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: "approved", authority_verified_at: { $type: "date" }, email_verified_at: { $type: "date" } }, { $inc: { revision: 1 } }, { session });
      if (!company.matchedCount) throw new Error("Company not found, suspended or not verified");
      if (!await lockSharedStudent({ id: sid }, session)) throw new Error("Student not found");
      const removed = await Shortlist.deleteOne({ company_id: c.id, student_id: sid }, { session });
      if (!removed.deletedCount) await Shortlist.updateOne({ company_id: c.id, student_id: sid }, { $setOnInsert: { created_at: new Date().toISOString() } }, { upsert: true, session });
    });
  } finally { await session.endSession(); }
  revalidatePath("/dashboard", "layout");
}
export async function subscribe(fd: FormData) {
  const c = await requireCompany();
  const plan = text(fd, "plan", 20) as PlanId;
  if (!["starter", "growth", "enterprise"].includes(plan)) throw new Error("Invalid plan");
  const renews = new Date(Date.now() + 30 * 86400_000).toISOString().replace("T", " ").slice(0, 19);
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const company = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: "approved", authority_verified_at: { $type: "date" }, email_verified_at: { $type: "date" } }, { $set: { plan, plan_renews_at: renews }, $inc: { revision: 1 } }, { session });
      if (!company.matchedCount) throw new Error("Company not found, suspended or not verified");
      await Payment.create([{ id: await nextId("payments", session), company_id: c.id, plan, amount: PLANS[plan].price, payment_mode: "simulated" }], { session });
    });
  } finally { await session.endSession(); }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/billing?subscribed=1");
}
export async function cancelSubscription() {
  const c = await requireCompany();
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const company = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: "approved", authority_verified_at: { $type: "date" }, email_verified_at: { $type: "date" } }, { $set: { plan: "none", plan_renews_at: null }, $inc: { revision: 1 } }, { session });
      if (!company.matchedCount) throw new Error("Company not found, suspended or not verified");
      await OpportunityModel.updateMany({ company_id: c.id, status: "open" }, {
        $set: { status: "draft" }, $max: { last_activity_at: new Date().toISOString() },
      }, { session });
    });
  } finally { await session.endSession(); }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/billing");
}
export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireAccount();
  const name = text(fd, "name", 120), industry = text(fd, "industry", 80), website = text(fd, "website", 200);
  const country = countryName(fd.get("country"));
  if (!name || !industry) return { error: "Company name and industry are required." };
  if (!country) return { error: "Select a country from the list." };
  const identityChanged = name !== c.name || country !== (c.country ?? "");
  if (c.verificationStatus === "approved" && identityChanged) return { error: "Contact an administrator to change the name or country of a verified company." };
  if (website && !/^https?:\/\/.+\..+/.test(website)) return { error: "Website must start with http:// or https://" };
  const result = await CompanyModel.updateOne({ id: c.id, suspended: { $ne: true }, verification_status: c.verificationStatus === "not_submitted" ? { $exists: false } : c.verificationStatus }, { $set: { name, industry, website: website || null,
    size: text(fd, "size", 30) || null, country: country, description: text(fd, "description", 1000) || null },
    ...(identityChanged ? { $inc: { verification_revision: 1, revision: 1 } } : {}) });
  if (!result.matchedCount) return { error: "Account status changed. Refresh the page and try again." };
  revalidatePath("/dashboard", "layout");
  return { ok: "Profile saved." };
}
