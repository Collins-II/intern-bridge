import { authorized, body, fail, json, parseStudent, unauthorized, upsertStudent, validExternalId } from "@/lib/api";
import { getStudentByExternal } from "@/lib/students";

export async function PUT(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const { externalId } = await params;
  if (!validExternalId(externalId)) return fail("Invalid student id");
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const s = parseStudent(b);
  if (typeof s === "string") return fail(s, 422);
  await upsertStudent(externalId, s);
  const st = await getStudentByExternal(externalId);
  if (!st) throw new Error("Student disappeared after sync");
  return json({ data: { externalId, rating: st.rating } });
}

export async function GET(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const st = await getStudentByExternal((await params).externalId);
  if (!st) return fail("Student not found", 404);
  return json({ data: { externalId: st.externalId, rating: st.rating, averageScore: st.avgScore, records: st.records } });
}
