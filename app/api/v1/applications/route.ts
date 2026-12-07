import mongoose from "mongoose";
import { authorized, body, fail, json, parseStudent, str, unauthorized, upsertStudent, validExternalId } from "@/lib/api";
import { Application, CompanyModel, OpportunityModel, StudentModel, connectDB, isDuplicateKey, nextId } from "@/lib/db";
import { getPublic } from "@/lib/opportunities";
import { isActive } from "@/lib/plans";

export async function POST(req: Request) {
  if (!authorized(req)) return unauthorized();
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const opp = await getPublic(Number(b.opportunityId));
  if (!opp) return fail("Opportunity not found or closed", 404);
  const ext = str(b.studentId, 100);
  if (!ext || !validExternalId(ext)) return fail("studentId is required", 422);
  if (!b.student || typeof b.student !== "object" || Array.isArray(b.student)) return fail("student.name is required", 422);
  const s = parseStudent(b.student as Record<string, unknown>);
  if (typeof s === "string") return fail(`student.${s}`, 422);
  const sid = await upsertStudent(ext, s);
  const session = await mongoose.startSession();
  let id: number | null;
  try {
    id = await session.withTransaction(async () => {
      const company = await CompanyModel.findOneAndUpdate({ id: opp.companyId }, { $inc: { revision: 1 } }, { new: true, session }).lean();
      const current = await OpportunityModel.findOne({ id: opp.id, company_id: opp.companyId, status: "open",
        $or: [{ deadline: null }, { deadline: { $gte: new Date().toISOString().slice(0, 10) } }] }).session(session).lean();
      if (!company || company.suspended || company.verification_status !== "approved" || !current || !isActive(company.plan, company.plan_renews_at ?? null)) return null;
      const applicationId = await nextId("applications", session);
      await Application.create([{ id: applicationId, opportunity_id: opp.id, student_id: sid, cover_note: str(b.coverNote, 2000) }], { session });
      return applicationId;
    });
  } catch (error) {
    if (isDuplicateKey(error) && await Application.exists({ opportunity_id: opp.id, student_id: sid }))
      return fail("Student has already applied to this opportunity", 409);
    throw error;
  } finally { await session.endSession(); }
  if (id === null) return fail("Opportunity not found or closed", 404);
  return json({ data: { id, status: "applied" } }, 201);
}
export async function GET(req: Request) {
  if (!authorized(req)) return unauthorized();
  const ext = new URL(req.url).searchParams.get("studentId");
  if (!ext) return fail("studentId query parameter is required", 422);
  await connectDB();
  const student = await StudentModel.findOne({ external_id: ext }).lean();
  if (!student) return json({ data: [] });
  const apps = await Application.find({ student_id: student.id }).sort({ id: -1 }).lean();
  const opportunities = await OpportunityModel.find({ id: { $in: apps.map((a) => a.opportunity_id) } }).lean();
  const companies = await CompanyModel.find({ id: { $in: opportunities.map((o) => o.company_id) } }).lean();
  const rows = apps.flatMap((a) => {
    const o = opportunities.find((item) => item.id === a.opportunity_id);
    const c = companies.find((item) => item.id === o?.company_id);
    return o && c ? [{ id: a.id, status: a.status, createdAt: a.created_at, opportunityId: o.id, title: o.title, company: c.name }] : [];
  });
  return json({ data: rows });
}
