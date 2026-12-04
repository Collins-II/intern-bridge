import { db } from "./db";
import type { Plan } from "./plans";

const month = () => new Date().toISOString().slice(0, 7);

export function viewsUsed(companyId: number): number {
  return (db().prepare("SELECT COUNT(*) c FROM profile_views WHERE company_id = ? AND month = ?").get(companyId, month()) as { c: number }).c;
}

/** Grants full-profile access for this month, counting each student once per month against the plan quota. */
export function consumeView(companyId: number, studentId: number, plan: Plan): boolean {
  if (plan.id === "none") return false;
  const m = month();
  if (db().prepare("SELECT 1 FROM profile_views WHERE company_id=? AND student_id=? AND month=?").get(companyId, studentId, m)) return true;
  if (plan.views !== -1 && viewsUsed(companyId) >= plan.views) return false;
  db().prepare("INSERT INTO profile_views (company_id,student_id,month) VALUES (?,?,?)").run(companyId, studentId, m);
  return true;
}

export function hasViewed(companyId: number, studentId: number): boolean {
  return !!db().prepare("SELECT 1 FROM profile_views WHERE company_id=? AND student_id=? AND month=?").get(companyId, studentId, month());
}
