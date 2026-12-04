import { db } from "./db";
import { isActive } from "./plans";

export const TYPES = ["internship", "graduate-program", "attachment", "part-time"] as const;
export const MODES = ["onsite", "hybrid", "remote"] as const;
export const APP_STATUSES = ["applied", "reviewing", "shortlisted", "interview", "offered", "rejected"] as const;

export interface Opportunity {
  id: number; companyId: number; company: string; industry: string; title: string; description: string;
  location: string | null; workMode: string; type: string; stipend: string | null; skills: string[];
  deadline: string | null; status: string; createdAt: string; applicants?: number;
}

type Row = Record<string, string | number | null>;

const SELECT = `SELECT o.*, c.name company, c.industry, c.plan, c.plan_renews_at,
  (SELECT COUNT(*) FROM applications a WHERE a.opportunity_id = o.id) applicants
  FROM opportunities o JOIN companies c ON c.id = o.company_id`;

function map(r: Row): Opportunity {
  return {
    id: r.id as number, companyId: r.company_id as number, company: r.company as string, industry: r.industry as string,
    title: r.title as string, description: r.description as string, location: r.location as string | null,
    workMode: r.work_mode as string, type: r.type as string, stipend: r.stipend as string | null,
    skills: JSON.parse((r.skills as string) || "[]"), deadline: r.deadline as string | null,
    status: r.status as string, createdAt: r.created_at as string, applicants: Number(r.applicants ?? 0),
  };
}

export function toPublic(o: Opportunity) {
  return {
    id: o.id, company: o.company, industry: o.industry, title: o.title, description: o.description,
    location: o.location, workMode: o.workMode, type: o.type, stipend: o.stipend, skills: o.skills,
    deadline: o.deadline, createdAt: o.createdAt,
  };
}

const today = () => new Date().toISOString().slice(0, 10);

/** Opportunities visible to students: open, not past deadline, posted by a company with an active subscription. */
export function listPublic(f: { q?: string; type?: string; mode?: string; page: number; limit: number }) {
  const rows = (db().prepare(`${SELECT} WHERE o.status = 'open' AND (o.deadline IS NULL OR o.deadline >= ?) ORDER BY o.id DESC`)
    .all(today()) as Row[]).filter((r) => isActive(r.plan as string, r.plan_renews_at as string | null)).map(map);
  const q = f.q?.toLowerCase();
  const items = rows.filter((o) =>
    (!f.type || o.type === f.type) && (!f.mode || o.workMode === f.mode) &&
    (!q || `${o.title} ${o.company} ${o.skills.join(" ")} ${o.location ?? ""}`.toLowerCase().includes(q)));
  return { items: items.slice((f.page - 1) * f.limit, f.page * f.limit), total: items.length };
}

export function getPublic(id: number): Opportunity | null {
  const r = db().prepare(`${SELECT} WHERE o.id = ? AND o.status = 'open' AND (o.deadline IS NULL OR o.deadline >= ?)`)
    .get(id, today()) as Row | undefined;
  return r && isActive(r.plan as string, r.plan_renews_at as string | null) ? map(r) : null;
}

export function listForCompany(companyId: number): Opportunity[] {
  return (db().prepare(`${SELECT} WHERE o.company_id = ? ORDER BY o.id DESC`).all(companyId) as Row[]).map(map);
}

export function getForCompany(companyId: number, id: number): Opportunity | null {
  const r = db().prepare(`${SELECT} WHERE o.company_id = ? AND o.id = ?`).get(companyId, id) as Row | undefined;
  return r ? map(r) : null;
}

export function countOpen(companyId: number): number {
  return (db().prepare("SELECT COUNT(*) c FROM opportunities WHERE company_id = ? AND status = 'open'").get(companyId) as { c: number }).c;
}
