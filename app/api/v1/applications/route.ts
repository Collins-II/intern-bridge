import { authorized, body, fail, json, parseStudent, positiveId, str, unauthorized, validExternalId } from "@/lib/api";
import { listApplications, receipt } from "@/lib/applications";
import { Application, CompanyModel, OpportunityModel, StudentModel, campusTransaction, nextId } from "@/lib/db";
import { isActive } from "@/lib/plans";
import { createSharedStudent, lockSharedStudent } from "@/lib/students";

export async function POST(req: Request) {
  if (!authorized(req)) return unauthorized();
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const opportunityId = positiveId(b.opportunityId);
  if (!opportunityId) return fail("Invalid opportunityId", 422);
  const externalId = typeof b.studentId === "string" ? b.studentId.trim() : "";
  if (!validExternalId(externalId)) return fail("A valid studentId is required", 422);
  const studentInput = b.student && typeof b.student === "object" && !Array.isArray(b.student) ? b.student as Record<string, unknown> : null;
  if (b.consent === false || studentInput?.consent === false) return fail("Student sharing consent is required", 403);
  const coverNote = str(b.coverNote, 2000);

  const result = await campusTransaction(async (session) => {
    const student = await StudentModel.findOne({ external_id: externalId }).session(session).lean();
    if (student?.withdrawn_at) return { error: "Student sharing has been withdrawn", status: 409 } as const;
    if (student) {
      const existing = await Application.findOne({ opportunity_id: opportunityId, student_id: student.id }).session(session).lean();
      if (existing) return { data: receipt(existing), status: 200 } as const;
    }

    const now = new Date().toISOString();
    const opportunity = await OpportunityModel.findOne({ id: opportunityId, status: "open",
      $or: [{ deadline: null }, { deadline: { $gte: now.slice(0, 10) } }] }).session(session).lean();
    if (opportunity?.company_id == null) return { error: "Opportunity not found or closed", status: 404 } as const;
    const company = await CompanyModel.findOneAndUpdate({ id: opportunity.company_id, suspended: { $ne: true }, verification_status: "approved", authority_verified_at: { $type: "date" }, email_verified_at: { $type: "date" } },
      { $inc: { revision: 1 } }, { returnDocument: "after", session }).lean();
    if (!company || !isActive(company.plan, company.plan_renews_at ?? null)) {
      return { error: "Opportunity not found or closed", status: 404 } as const;
    }

    let studentId: number;
    if (student) {
      const locked = await lockSharedStudent({ id: student.id }, session);
      if (!locked) return { error: "Student sharing has been withdrawn", status: 409 } as const;
      studentId = locked.id;
    } else {
      const profile = parseStudent(studentInput ?? {});
      if (typeof profile === "string") return { error: `student.${profile}`, status: 422 } as const;
      studentId = await createSharedStudent(externalId, profile, session);
    }
    const app = { id: await nextId("applications", session), opportunity_id: opportunityId, student_id: studentId,
      cover_note: coverNote, status: "applied", created_at: now, updated_at: now };
    await Application.create([app], { session });
    return { data: receipt(app), status: 201 } as const;
  });
  return result.error ? fail(result.error, result.status) : json({ data: result.data }, result.status);
}
export async function GET(req: Request) {
  if (!authorized(req)) return unauthorized();
  const ext = new URL(req.url).searchParams.get("studentId");
  if (!ext || !validExternalId(ext)) return fail("A valid studentId query parameter is required", 422);
  return json({ data: await listApplications(ext) });
}
