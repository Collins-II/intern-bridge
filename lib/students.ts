import { Performance, StudentModel, connectDB } from "./db";

export interface Student {
  id: number; externalId: string; name: string; email: string | null; university: string | null;
  major: string | null; gpa: number | null; graduationYear: number | null; level: string | null;
  skills: string[]; bio: string | null; avgScore: number | null; rating: number; records: number;
}

export interface PerfRecord {
  id: number; kind: string; title: string; score: number; note: string | null; createdAt: string;
}

export function computeRating(gpa: number | null, avg: number | null): number {
  const g = gpa == null ? null : Math.min(gpa, 4) / 4;
  const p = avg == null ? null : avg / 100;
  if (g == null && p == null) return 0;
  const v = g == null ? p! : p == null ? g : g * 0.4 + p * 0.6;
  return Math.round(v * 50) / 10;
}

type StudentRow = {
  id: number; external_id: string; name: string; email?: string | null; university?: string | null;
  major?: string | null; gpa?: number | null; graduation_year?: number | null; level?: string | null;
  skills: string[]; bio?: string | null; scores: { avg: number; count: number }[];
};

function map(r: StudentRow): Student {
  const avg = r.scores[0]?.avg ?? null;
  return {
    id: r.id, externalId: r.external_id, name: r.name, email: r.email ?? null,
    university: r.university ?? null, major: r.major ?? null, gpa: r.gpa ?? null,
    graduationYear: r.graduation_year ?? null, level: r.level ?? null, skills: r.skills,
    bio: r.bio ?? null, avgScore: avg, rating: computeRating(r.gpa ?? null, avg), records: r.scores[0]?.count ?? 0,
  };
}

async function findStudents(match: Record<string, unknown>): Promise<Student[]> {
  await connectDB();
  const rows = await StudentModel.aggregate<StudentRow>([
    { $match: match },
    { $lookup: {
      from: "performance", localField: "id", foreignField: "student_id",
      pipeline: [{ $group: { _id: null, avg: { $avg: "$score" }, count: { $sum: 1 } } }],
      as: "scores",
    } },
  ]);
  return rows.map(map);
}

export async function getStudent(id: number): Promise<Student | null> {
  return (await findStudents({ id }))[0] ?? null;
}
export async function getStudentByExternal(externalId: string): Promise<Student | null> {
  return (await findStudents({ external_id: externalId }))[0] ?? null;
}
export async function getPerformance(studentId: number): Promise<PerfRecord[]> {
  await connectDB();
  const rows = await Performance.find({ student_id: studentId }).sort({ created_at: -1, id: -1 }).limit(100).lean();
  return rows.map((r) => ({ id: r.id, kind: r.kind ?? "", title: r.title ?? "", score: r.score ?? 0, note: r.note ?? null, createdAt: r.created_at }));
}

export interface TalentFilter {
  q?: string; university?: string; major?: string; minGpa?: number; minRating?: number;
  year?: number; sort?: "rating" | "gpa" | "recent"; page?: number;
}
export const PAGE_SIZE = 12;
const literal = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function searchStudents(f: TalentFilter): Promise<{ items: Student[]; total: number }> {
  const match: Record<string, unknown> = {};
  if (f.q) {
    const regex = new RegExp(literal(f.q), "i");
    match.$or = [{ name: regex }, { skills: regex }, { major: regex }];
  }
  if (f.university) match.university = f.university;
  if (f.major) match.major = new RegExp(literal(f.major), "i");
  if (f.minGpa) match.gpa = { $gte: f.minGpa };
  if (f.year) match.graduation_year = f.year;
  const rows = (await findStudents(match)).filter((s) => !f.minRating || s.rating >= f.minRating);
  const sort = f.sort ?? "rating";
  rows.sort((a, b) => sort === "gpa" ? (b.gpa ?? 0) - (a.gpa ?? 0) : sort === "recent" ? b.id - a.id : b.rating - a.rating);
  const page = Math.max(1, f.page ?? 1);
  return { items: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: rows.length };
}
export async function universities(): Promise<string[]> {
  await connectDB();
  return (await StudentModel.distinct("university", { university: { $nin: [null, ""] } })).sort();
}
export function maskName(name: string): string {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
}
export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
