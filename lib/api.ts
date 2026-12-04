import { createHash, timingSafeEqual } from "node:crypto";
import { db } from "./db";

const digest = (s: string) => createHash("sha256").update(s).digest();

export function authorized(req: Request): boolean {
  const key = process.env.CAMPUS_API_KEY;
  if (!key) return false;
  const h = req.headers.get("authorization");
  const given = h?.startsWith("Bearer ") ? h.slice(7) : req.headers.get("x-api-key");
  return !!given && timingSafeEqual(digest(given), digest(key));
}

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

export function upsertStudent(externalId: string, s: StudentInput): number {
  const d = db();
  d.prepare(
    `INSERT INTO students (external_id,name,email,university,major,gpa,graduation_year,level,skills,bio)
     VALUES (?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(external_id) DO UPDATE SET name=excluded.name,email=excluded.email,university=excluded.university,
     major=excluded.major,gpa=excluded.gpa,graduation_year=excluded.graduation_year,level=excluded.level,
     skills=excluded.skills,bio=excluded.bio,updated_at=datetime('now')`,
  ).run(externalId, s.name, s.email, s.university, s.major, s.gpa, s.graduationYear, s.level, JSON.stringify(s.skills), s.bio);
  return (d.prepare("SELECT id FROM students WHERE external_id = ?").get(externalId) as { id: number }).id;
}

export const validExternalId = (id: string) => /^[\w.-]{1,100}$/.test(id);
