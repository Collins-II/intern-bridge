import { Application, CompanyModel, OpportunityModel, connectDB } from "./db";
import { isActive } from "./plans";
import { matchesOpportunityFilters } from "./opportunity-filters";

export const TYPES = ["internship", "graduate-program", "attachment", "part-time"] as const;
export const MODES = ["onsite", "hybrid", "remote"] as const;
export const APP_STATUSES = ["applied", "reviewing", "shortlisted", "interview", "offered", "rejected"] as const;
export interface Opportunity {
  id: number; companyId: number; company: string; industry: string; title: string; description: string;
  location: string | null; workMode: string; type: string; stipend: string | null; skills: string[];
  compensation: string | null; experience: string | null;
  deadline: string | null; status: string; createdAt: string; lastActivityAt: string; lastResponseAt: string | null; applicants?: number;
}

async function findOpportunities(filter: Record<string, unknown>): Promise<(Opportunity & { plan: string; renewsAt: string | null; suspended: boolean; verified: boolean })[]> {
  await connectDB();
  const rows = await OpportunityModel.find(filter).sort({ id: -1 }).lean();
  const ids = [...new Set(rows.map((r) => r.company_id).filter((id): id is number => id != null))];
  const companies = await CompanyModel.find({ id: { $in: ids } }).lean();
  const counts = await Application.aggregate<{ _id: number; count: number }>([
    { $match: { opportunity_id: { $in: rows.map((r) => r.id) } } },
    { $group: { _id: "$opportunity_id", count: { $sum: 1 } } },
  ]);
  return rows.flatMap((r) => {
    const c = companies.find((company) => company.id === r.company_id);
    if (!c) return [];
    return [{
      id: r.id, companyId: c.id, company: c.name ?? "", industry: c.industry ?? "",
      title: r.title ?? "", description: r.description ?? "", location: r.location ?? null,
      workMode: r.work_mode ?? "", type: r.type ?? "", stipend: r.stipend ?? null,
      compensation: r.compensation ?? null, experience: r.experience ?? null,
      skills: r.skills, deadline: r.deadline ?? null, status: r.status ?? "",
      createdAt: r.created_at, lastActivityAt: r.last_activity_at ?? r.created_at, lastResponseAt: r.last_response_at ?? null,
      applicants: counts.find((a) => a._id === r.id)?.count ?? 0,
      plan: c.plan, renewsAt: c.plan_renews_at ?? null, suspended: !!c.suspended, verified: c.verification_status === "approved" && !!c.authority_verified_at && !!c.email_verified_at,
    }];
  });
}
export function toPublic(o: Opportunity) {
  return { id: o.id, company: o.company, industry: o.industry, title: o.title, description: o.description,
    location: o.location, workMode: o.workMode, type: o.type, stipend: o.stipend, compensation: o.compensation, experience: o.experience, skills: o.skills,
    deadline: o.deadline, createdAt: o.createdAt, lastActivityAt: o.lastActivityAt, lastResponseAt: o.lastResponseAt };
}
const today = () => new Date().toISOString().slice(0, 10);
export async function listPublic(f: { q?: string; type?: string; mode?: string; location?: string; compensation?: string; experience?: string; before?: number; page: number; limit: number }) {
  const rows = await findOpportunities({ status: "open", $or: [{ deadline: null }, { deadline: { $gte: today() } }] });
  const q = f.q?.toLowerCase();
  const items = rows.filter((o) => o.verified && !o.suspended && isActive(o.plan, o.renewsAt) && (!f.before || o.id < f.before) &&
    (!f.type || o.type === f.type) && (!f.mode || o.workMode === f.mode) && matchesOpportunityFilters(o, f) &&
    (!q || `${o.title} ${o.company} ${o.skills.join(" ")} ${o.location ?? ""}`.toLowerCase().includes(q)));
  return { items: items.slice((f.page - 1) * f.limit, f.page * f.limit), total: items.length };
}
export async function getPublic(id: number): Promise<Opportunity | null> {
  const rows = await findOpportunities({ id, status: "open", $or: [{ deadline: null }, { deadline: { $gte: today() } }] });
  const r = rows[0];
  return r && r.verified && !r.suspended && isActive(r.plan, r.renewsAt) ? r : null;
}
export async function listForCompany(companyId: number): Promise<Opportunity[]> {
  return findOpportunities({ company_id: companyId });
}
export async function getForCompany(companyId: number, id: number): Promise<Opportunity | null> {
  return (await findOpportunities({ company_id: companyId, id }))[0] ?? null;
}
export async function countOpen(companyId: number): Promise<number> {
  await connectDB();
  return OpportunityModel.countDocuments({ company_id: companyId, status: "open" });
}
