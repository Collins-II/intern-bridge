import { StudentModel, connectDB, isDuplicateKey, nextId } from "./db";

export { authorized } from "./campus-auth";

export const json = (data: unknown, status = 200) => Response.json(data, { status });
export const fail = (message: string, status = 400) => Response.json({ error: message }, { status });
export const unauthorized = () => fail("Invalid or missing API key", 401);

export async function body(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b = await req.json();
    return b && typeof b === "object" && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export const str = (v: unknown, max: number): string | null =>
  typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;

export const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? v : null;

export function skillList(v: unknown): string[] {
  return Array.isArray(v)
    ? v.filter((s): s is string => typeof s === "string" && !!s.trim()).map((s) => s.trim().slice(0, 40)).slice(0, 30)
    : [];
}

export interface StudentInput {
  name: string; email: string | null; university: string | null; major: string | null; gpa: number | null;
  graduationYear: number | null; level: string | null; skills: string[]; bio: string | null;
}

export function parseStudent(b: Record<string, unknown>): StudentInput | string {
  const name = str(b.name, 120);
  if (!name) return "name is required";
  const email = str(b.email, 200);
  if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return "email is invalid";
  if (b.gpa != null && num(b.gpa, 0, 4) == null) return "gpa must be between 0 and 4";
  return {
    name, email, university: str(b.university, 160), major: str(b.major, 120), gpa: num(b.gpa, 0, 4),
    graduationYear: num(b.graduationYear, 1990, 2100), level: str(b.level, 40),
    skills: skillList(b.skills), bio: str(b.bio, 1000),
  };
}

export async function upsertStudent(externalId: string, s: StudentInput): Promise<number> {
  await connectDB();
  const fields = { name: s.name, email: s.email, university: s.university, major: s.major, gpa: s.gpa,
    graduation_year: s.graduationYear, level: s.level, skills: s.skills, bio: s.bio, updated_at: new Date().toISOString() };
  const existing = await StudentModel.findOneAndUpdate({ external_id: externalId }, { $set: fields }, { new: true }).lean();
  if (existing) return existing.id;
  const id = await nextId("students");
  try {
    await StudentModel.create({ id, external_id: externalId, ...fields });
    return id;
  } catch (error) {
    if (!isDuplicateKey(error)) throw error;
    const updated = await StudentModel.findOneAndUpdate({ external_id: externalId }, { $set: fields }, { new: true }).lean();
    if (!updated) throw error;
    return updated.id;
  }
}

export const validExternalId = (id: string) => /^[\w.-]{1,100}$/.test(id);
