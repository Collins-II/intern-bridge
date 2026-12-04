import { authorized, body, fail, json, num, str, unauthorized } from "@/lib/api";
import { Performance, nextId } from "@/lib/db";
import { getStudentByExternal } from "@/lib/students";

const KINDS = ["course", "assessment", "project", "attendance", "peer", "internship"];

export async function POST(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!authorized(req)) return unauthorized();
  const st = await getStudentByExternal((await params).externalId);
  if (!st) return fail("Student not found; sync the profile first with PUT /api/v1/students/{id}", 404);
  const b = await body(req);
  if (!b) return fail("Invalid JSON body");
  const records = Array.isArray(b.records) ? b.records.slice(0, 100) : [b];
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
  for (const [kind, title, score, note] of parsed) {
    const id = await nextId("performance");
    await Performance.updateOne({ student_id: st.id, kind, title }, {
      $set: { score, note, created_at: new Date().toISOString() }, $setOnInsert: { id },
    }, { upsert: true });
  }
  const updated = await getStudentByExternal(st.externalId);
  if (!updated) throw new Error("Student disappeared after performance sync");
  return json({ data: { added: parsed.length, rating: updated.rating, averageScore: updated.avgScore } }, 201);
}
