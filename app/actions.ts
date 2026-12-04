"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import {
  createSession, destroySession, hashPassword, loginAllowed, recordLogin, requireCompany, verifyPassword,
} from "@/lib/auth";
import { PLANS, type PlanId } from "@/lib/plans";
import { APP_STATUSES, MODES, TYPES, countOpen, getForCompany } from "@/lib/opportunities";
import { headers } from "next/headers";

export interface FormState { error?: string; ok?: string }

const text = (fd: FormData, k: string, max: number) => String(fd.get(k) ?? "").trim().slice(0, max);

export async function register(_: FormState, fd: FormData): Promise<FormState> {
  const name = text(fd, "name", 120), industry = text(fd, "industry", 80);
  const email = text(fd, "email", 200).toLowerCase(), password = String(fd.get("password") ?? "");
  const website = text(fd, "website", 200);
  if (!name || !industry) return { error: "Company name and industry are required." };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter a valid work email." };
  if (password.length < 10 || password.length > 128) return { error: "Password must be 10–128 characters." };
  if (password !== String(fd.get("confirm") ?? "")) return { error: "Passwords do not match." };
  if (website && !/^https?:\/\/.+\..+/.test(website)) return { error: "Website must start with http:// or https://" };
  const d = db();
  if (d.prepare("SELECT 1 FROM users WHERE email = ?").get(email)) return { error: "An account with this email already exists." };
  const u = d.prepare("INSERT INTO users (email,password_hash) VALUES (?,?)").run(email, hashPassword(password));
  d.prepare("INSERT INTO companies (user_id,name,industry,website,size,country,description) VALUES (?,?,?,?,?,?,?)")
    .run(Number(u.lastInsertRowid), name, industry, website || null, text(fd, "size", 30) || null, text(fd, "country", 60) || null, null);
  await createSession(Number(u.lastInsertRowid));
  redirect("/dashboard/billing?welcome=1");
}

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const email = text(fd, "email", 200).toLowerCase(), password = String(fd.get("password") ?? "");
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0] ?? "local";
  const key = `${ip}|${email}`;
  if (!loginAllowed(key)) return { error: "Too many attempts. Try again in 15 minutes." };
  const u = db().prepare("SELECT id, password_hash FROM users WHERE email = ?").get(email) as { id: number; password_hash: string } | undefined;
  // Always hash-compare so response time does not reveal whether the account exists.
  const ok = verifyPassword(password, u?.password_hash ?? "00:00") && !!u;
  recordLogin(key, ok);
  if (!ok) return { error: "Invalid email or password." };
  await createSession(u!.id);
  redirect("/dashboard");
}

export async function logout() {
  await destroySession();
  redirect("/");
}

export async function saveOpportunity(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireCompany();
  const id = Number(fd.get("id")) || 0;
  const title = text(fd, "title", 140), description = text(fd, "description", 5000);
  const type = text(fd, "type", 30), mode = text(fd, "workMode", 20), status = text(fd, "status", 10);
  const deadline = text(fd, "deadline", 10);
  if (title.length < 3 || description.length < 20) return { error: "Add a title and a description (20+ characters)." };
  if (!(TYPES as readonly string[]).includes(type) || !(MODES as readonly string[]).includes(mode)) return { error: "Invalid type or work mode." };
  if (!["open", "draft", "closed"].includes(status)) return { error: "Invalid status." };
  if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return { error: "Invalid deadline." };
  const existing = id ? getForCompany(c.id, id) : null;
  if (id && !existing) return { error: "Opportunity not found." };
  if (status === "open" && existing?.status !== "open") {
    if (c.plan.id === "none") return { error: "An active subscription is required to publish opportunities." };
    if (c.plan.opportunities !== -1 && countOpen(c.id) >= c.plan.opportunities)
      return { error: `Your ${c.plan.name} plan allows ${c.plan.opportunities} open opportunities. Close one or upgrade.` };
  }
  const skills = JSON.stringify(text(fd, "skills", 400).split(",").map((s) => s.trim()).filter(Boolean).slice(0, 20));
  const args = [title, description, text(fd, "location", 120) || null, mode, type, text(fd, "stipend", 60) || null, skills, deadline || null, status];
  if (existing) {
    db().prepare("UPDATE opportunities SET title=?,description=?,location=?,work_mode=?,type=?,stipend=?,skills=?,deadline=?,status=? WHERE id=? AND company_id=?")
      .run(...args, id, c.id);
  } else {
    db().prepare("INSERT INTO opportunities (title,description,location,work_mode,type,stipend,skills,deadline,status,company_id) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(...args, c.id);
  }
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/opportunities");
}

export async function deleteOpportunity(fd: FormData) {
  const c = await requireCompany();
  db().prepare("DELETE FROM opportunities WHERE id = ? AND company_id = ?").run(Number(fd.get("id")), c.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/opportunities");
}

export async function setApplicationStatus(fd: FormData) {
  const c = await requireCompany();
  const status = text(fd, "status", 20);
  if (!(APP_STATUSES as readonly string[]).includes(status)) return;
  db().prepare(
    `UPDATE applications SET status = ? WHERE id = ? AND opportunity_id IN (SELECT id FROM opportunities WHERE company_id = ?)`,
  ).run(status, Number(fd.get("id")), c.id);
  revalidatePath("/dashboard", "layout");
}

export async function toggleShortlist(fd: FormData) {
  const c = await requireCompany();
  const sid = Number(fd.get("studentId"));
  if (!db().prepare("SELECT 1 FROM students WHERE id = ?").get(sid)) return;
  const r = db().prepare("DELETE FROM shortlist WHERE company_id = ? AND student_id = ?").run(c.id, sid);
  if (!r.changes) db().prepare("INSERT INTO shortlist (company_id,student_id) VALUES (?,?)").run(c.id, sid);
  revalidatePath("/dashboard", "layout");
}

export async function subscribe(fd: FormData) {
  const c = await requireCompany();
  const plan = text(fd, "plan", 20) as PlanId;
  if (!["starter", "growth", "enterprise"].includes(plan)) return;
  // Sandbox checkout: no card data is collected or stored. Replace with a payment provider (e.g. Stripe) for production.
  const renews = new Date(Date.now() + 30 * 86400_000).toISOString().replace("T", " ").slice(0, 19);
  db().prepare("UPDATE companies SET plan = ?, plan_renews_at = ? WHERE id = ?").run(plan, renews, c.id);
  db().prepare("INSERT INTO payments (company_id,plan,amount) VALUES (?,?,?)").run(c.id, plan, PLANS[plan].price);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/billing?subscribed=1");
}

export async function cancelSubscription() {
  const c = await requireCompany();
  db().prepare("UPDATE companies SET plan = 'none', plan_renews_at = NULL WHERE id = ?").run(c.id);
  db().prepare("UPDATE opportunities SET status = 'draft' WHERE company_id = ? AND status = 'open'").run(c.id);
  revalidatePath("/dashboard", "layout");
  redirect("/dashboard/billing");
}

export async function updateProfile(_: FormState, fd: FormData): Promise<FormState> {
  const c = await requireCompany();
  const name = text(fd, "name", 120), industry = text(fd, "industry", 80), website = text(fd, "website", 200);
  if (!name || !industry) return { error: "Company name and industry are required." };
  if (website && !/^https?:\/\/.+\..+/.test(website)) return { error: "Website must start with http:// or https://" };
  db().prepare("UPDATE companies SET name=?,industry=?,website=?,size=?,country=?,description=? WHERE id=?")
    .run(name, industry, website || null, text(fd, "size", 30) || null, text(fd, "country", 60) || null, text(fd, "description", 1000) || null, c.id);
  revalidatePath("/dashboard", "layout");
  return { ok: "Profile saved." };
}
