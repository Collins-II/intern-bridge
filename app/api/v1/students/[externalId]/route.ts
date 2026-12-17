import { authorized, body, fail, json, parseStudent, unauthorized, validExternalId } from "@/lib/api";
import { consentTimestamp, parseConsent } from "@/lib/student-consent";
import { getStudentByExternal, syncStudent } from "@/lib/students";

export async function PUT(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const { externalId } = await params;
  if (!validExternalId(externalId)) return fail("Invalid student id");
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const event = parseConsent(b);
  if (typeof event === "string") return fail(event, 422);
  const profile = event?.granted === false ? null : parseStudent(b);
  if (typeof profile === "string") return fail(profile, 422);
  const result = await syncStudent(externalId, profile, event);
  return result.error ? fail(result.error, 409) : json({ data: result.data });
}

export async function GET(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const { externalId } = await params;
  if (!validExternalId(externalId)) return fail("Invalid student id");
  const st = await getStudentByExternal(externalId);
  if (!st) return fail("Student not found", 404);
  return json({ data: { externalId, consent: true, consentUpdatedAt: st.consentUpdatedAt, rating: st.rating, averageScore: st.avgScore, records: st.records } });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const { externalId } = await params;
  if (!validExternalId(externalId)) return fail("Invalid student id");
  const timestamp = new URL(req.url).searchParams.get("consentUpdatedAt");
  const at = consentTimestamp(timestamp);
  if (timestamp !== null && !at) return fail("consentUpdatedAt must be a non-future UTC ISO timestamp", 422);
  const result = await syncStudent(externalId, null, { granted: false, at: at ?? undefined });
  return result.error ? fail(result.error, 409) : json({ data: result.data });
}
