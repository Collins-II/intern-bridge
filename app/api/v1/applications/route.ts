import { authorized, body, fail, json, parseStudent, str, unauthorized, upsertStudent, validExternalId } from "@/lib/api";
import { db } from "@/lib/db";
import { getPublic } from "@/lib/opportunities";

export async function POST(req: Request) {
  if (!authorized(req)) return unauthorized();
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const opp = getPublic(Number(b.opportunityId));
  if (!opp) return fail("Opportunity not found or closed", 404);
  const ext = str(b.studentId, 100);
  if (!ext || !validExternalId(ext)) return fail("studentId is required", 422);
  const s = parseStudent((b.student ?? {}) as Record<string, unknown>);
  if (typeof s === "string") return fail(`student.${s}`, 422);
  const sid = upsertStudent(ext, s);
  try {
    const r = db().prepare("INSERT INTO applications (opportunity_id,student_id,cover_note) VALUES (?,?,?)")
      .run(opp.id, sid, str(b.coverNote, 2000));
    return json({ data: { id: Number(r.lastInsertRowid), status: "applied" } }, 201);
  } catch {
    return fail("Student has already applied to this opportunity", 409);
  }
}

export async function GET(req: Request) {
  if (!authorized(req)) return unauthorized();
  const ext = new URL(req.url).searchParams.get("studentId");
  if (!ext) return fail("studentId query parameter is required", 422);
  const rows = db().prepare(
    `SELECT a.id, a.status, a.created_at createdAt, o.id opportunityId, o.title, c.name company
     FROM applications a JOIN students s ON s.id = a.student_id
     JOIN opportunities o ON o.id = a.opportunity_id JOIN companies c ON c.id = o.company_id
     WHERE s.external_id = ? ORDER BY a.id DESC`,
  ).all(ext);
  return json({ data: rows });
}
