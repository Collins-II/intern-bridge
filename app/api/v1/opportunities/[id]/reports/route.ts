import { authorized, body, fail, json, positiveId, unauthorized } from "@/lib/api";
import { OpportunityReport, connectDB, isDuplicateKey } from "@/lib/db";
import { getPublic } from "@/lib/opportunities";

const reasons = ["misleading", "scam", "inappropriate", "outdated", "other"];
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!authorized(req)) return unauthorized();
  const id = positiveId((await params).id);
  if (!id) return fail("Opportunity not found", 404);
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  if (typeof b.reportId !== "string" || !uuidV4.test(b.reportId)) return fail("reportId must be a UUID v4", 422);
  if (typeof b.reason !== "string" || !reasons.includes(b.reason)) return fail(`reason must be one of: ${reasons.join(", ")}`, 422);
  const reportId = b.reportId.toLowerCase();
  const reason = b.reason;
  const identity = { opportunity_id: id, report_id: reportId };
  await connectDB();
  const replay = (report: { reason: string; created_at: string }) => report.reason === reason
    ? json({ data: { reportId, opportunityId: id, reason, createdAt: report.created_at } })
    : fail("reportId was already used with a different reason", 409);

  const existing = await OpportunityReport.findOne(identity).lean();
  if (existing) return replay(existing);
  if (!await getPublic(id)) return fail("Opportunity not found", 404);
  try {
    const report = await OpportunityReport.create({ ...identity, reason });
    return json({ data: { reportId, opportunityId: id, reason, createdAt: report.created_at } }, 201);
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const stored = await OpportunityReport.findOne(identity).lean();
    if (!stored) throw error;
    return replay(stored);
  }
}
