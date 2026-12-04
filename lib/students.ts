import { db } from "./db";

export interface Student {
  id: number;
  externalId: string;
  name: string;
  email: string | null;
  university: string | null;
  major: string | null;
  gpa: number | null;
  graduationYear: number | null;
  level: string | null;
  skills: string[];
  bio: string | null;
  avgScore: number | null;
  rating: number; // 0-5
  records: number;
}

export interface PerfRecord {
  id: number;
  kind: string;
  title: string;
  score: number;
  note: string | null;
  createdAt: string;
}

/** 40% GPA (4.0 scale) + 60% average assessed performance, scaled to 0-5. */
export function computeRating(gpa: number | null, avg: number | null): number {
  const g = gpa == null ? null : Math.min(gpa, 4) / 4;
  const p = avg == null ? null : avg / 100;
  if (g == null && p == null) return 0;
  const v = g == null ? p! : p == null ? g : g * 0.4 + p * 0.6;
  return Math.round(v * 50) / 10;
}

type Row = Record<string, string | number | null>;

function map(r: Row): Student {
  const avg = r.avg == null ? null : Number(r.avg);
  return {
    id: r.id as number, externalId: r.external_id as string, name: r.name as string, email: r.email as string | null,
    university: r.university as string | null, major: r.major as string | null, gpa: r.gpa as number | null,
    graduationYear: r.graduation_year as number | null, level: r.level as string | null,
    skills: JSON.parse((r.skills as string) || "[]"), bio: r.bio as string | null,
    avgScore: avg, rating: computeRating(r.gpa as number | null, avg), records: Number(r.records ?? 0),
  };
}

const BASE = `SELECT s.*, (SELECT AVG(score) FROM performance p WHERE p.student_id = s.id) avg,
  (SELECT COUNT(*) FROM performance p WHERE p.student_id = s.id) records FROM students s`;

export function getStudent(id: number): Student | null {
  const r = db().prepare(`${BASE} WHERE s.id = ?`).get(id) as Row | undefined;
  return r ? map(r) : null;
}

export function getStudentByExternal(externalId: string): Student | null {
  const r = db().prepare(`${BASE} WHERE s.external_id = ?`).get(externalId) as Row | undefined;
  return r ? map(r) : null;
}

export function getPerformance(studentId: number): PerfRecord[] {
  return (db().prepare("SELECT * FROM performance WHERE student_id = ? ORDER BY created_at DESC, id DESC LIMIT 100")
    .all(studentId) as Row[]).map((r) => ({
    id: r.id as number, kind: r.kind as string, title: r.title as string, score: r.score as number,
    note: r.note as string | null, createdAt: r.created_at as string,
  }));
}

export interface TalentFilter {
  q?: string; university?: string; major?: string; minGpa?: number; minRating?: number;
  year?: number; sort?: "rating" | "gpa" | "recent"; page?: number;
}

export const PAGE_SIZE = 12;

const like = (s: string) => `%${s.replace(/[\\%_]/g, "\\$&")}%`;

export function searchStudents(f: TalentFilter): { items: Student[]; total: number } {
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (f.q) {
    where.push("(s.name LIKE ? ESCAPE '\\' OR s.skills LIKE ? ESCAPE '\\' OR s.major LIKE ? ESCAPE '\\')");
    args.push(like(f.q), like(f.q), like(f.q));
  }
  if (f.university) { where.push("s.university = ?"); args.push(f.university); }
  if (f.major) { where.push("s.major LIKE ? ESCAPE '\\'"); args.push(like(f.major)); }
  if (f.minGpa) { where.push("s.gpa >= ?"); args.push(f.minGpa); }
  if (f.year) { where.push("s.graduation_year = ?"); args.push(f.year); }
  const rows = (db().prepare(`${BASE} ${where.length ? "WHERE " + where.join(" AND ") : ""}`).all(...args) as Row[]).map(map)
    .filter((s) => !f.minRating || s.rating >= f.minRating);
  const sort = f.sort ?? "rating";
  rows.sort((a, b) => sort === "gpa" ? (b.gpa ?? 0) - (a.gpa ?? 0) : sort === "recent" ? b.id - a.id : b.rating - a.rating);
  const page = Math.max(1, f.page ?? 1);
  return { items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: rows.length };
}

export function universities(): string[] {
  return (db().prepare("SELECT DISTINCT university u FROM students WHERE university IS NOT NULL ORDER BY u").all() as { u: string }[]).map((r) => r.u);
}

export function maskName(name: string): string {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
}

export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
