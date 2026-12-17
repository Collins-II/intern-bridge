import type { ClientSession } from "mongoose";
import { Application, CompanyModel, OpportunityModel, StudentModel, connectDB } from "./db";
import { sharedStudent } from "./students";

type ApplicationRow = { id: number; status?: string | null; opportunity_id?: number | null; created_at: string; updated_at?: string | null };

export function receipt(row: ApplicationRow) {
  return {
    id: row.id, status: row.status ?? "applied", opportunityId: row.opportunity_id ?? null,
    createdAt: row.created_at, updatedAt: row.updated_at ?? row.created_at,
  };
}

export async function listApplications(externalId: string, id?: number) {
  await connectDB();
  const student = await StudentModel.findOne({ external_id: externalId, ...sharedStudent }).select("id").lean();
  if (!student) return [];
  const apps = await Application.find({ student_id: student.id, ...(id === undefined ? {} : { id }) }).sort({ id: -1 }).lean();
  if (!apps.length) return [];
  const opportunities = await OpportunityModel.find({ id: { $in: apps.map((app) => app.opportunity_id).filter((value) => value != null) } }).select("id company_id title").lean();
  const companies = await CompanyModel.find({ id: { $in: opportunities.map((o) => o.company_id).filter((value) => value != null) } }).select("id name").lean();
  const listings = new Map(opportunities.map((o) => [o.id, o]));
  const names = new Map(companies.map((c) => [c.id, c.name]));
  return apps.map((app) => {
    const listing = app.opportunity_id == null ? undefined : listings.get(app.opportunity_id);
    return { ...receipt(app), title: listing?.title ?? "", company: listing?.company_id == null ? "" : names.get(listing.company_id) ?? "" };
  });
}

export async function changeApplicationStatus(id: number, companyId: number, status: string, session: ClientSession) {
  const opportunityIds = await OpportunityModel.find({ company_id: companyId }).distinct("id").session(session);
  const now = new Date().toISOString();
  const app = await Application.findOneAndUpdate({ id, opportunity_id: { $in: opportunityIds }, status: { $ne: status } },
    { $set: { status, updated_at: now } }, { session }).select("opportunity_id").lean();
  if (app?.opportunity_id != null) {
    await OpportunityModel.updateOne({ id: app.opportunity_id, company_id: companyId }, {
      $max: { last_activity_at: now, ...(status === "applied" ? {} : { last_response_at: now }) },
    }, { session });
  }
}
