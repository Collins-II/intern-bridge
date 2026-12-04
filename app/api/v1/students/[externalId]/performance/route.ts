import { authorized, body, fail, json, num, str, unauthorized } from "@/lib/api";
import { db } from "@/lib/db";
import { getStudentByExternal } from "@/lib/students";

const KINDS = ["course", "assessment", "project", "attendance", "peer", "internship"];

export async function POST(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const st = getStudentByExternal((await params).externalId);
  if (!st) return fail("Student not found; sync the profile first with PUT /api/v1/students/{id}", 404);
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const records = Array.isArray(b.records) ? b.records.slice(0, 100) : [b];
  const ins = db().prepare("INSERT INTO performance (student_id,kind,title,score,note) VALUES (?,?,?,?,?)");
  const parsed: [string, string, number, string | null][] = [];
  for (const r of records) {
    const x = (r ?? {}) as Record<string, unknown>;
    const kind = str(x.kind, 20)?.toLowerCase();
    const title = str(x.title, 160);
    const score = num(x.score, 0, 100);
    if (!kind || !KINDS.includes(kind) || !title || score == null)
      return fail(`Each record needs kind (${KINDS.join("|")}), title and score 0-100`, 422);
    parsed.push([kind, title, score, str(x.note, 500)]);
  }
  // Re-syncing the same kind+title replaces the earlier record instead of duplicating it.
  const del = db().prepare("DELETE FROM performance WHERE student_id = ? AND kind = ? AND title = ?");
  for (const [k, t, s, n] of parsed) { del.run(st.id, k, t); ins.run(st.id, k, t, s, n); }
  const updated = getStudentByExternal(st.externalId)!;
  return json({ data: { added: parsed.length, rating: updated.rating, averageScore: updated.avgScore } }, 201);
}
