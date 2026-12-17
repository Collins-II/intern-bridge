import type { ClientSession } from "mongoose";
import type { StudentInput } from "./api";
import { Application, Performance, ProfileView, Shortlist, StudentModel, campusTransaction, connectDB, nextId } from "./db";
import { consentTransition, type ConsentEvent } from "./student-consent";

export const sharedStudent = { withdrawn_at: null } as const;

export interface Student {
  id: number; externalId: string; name: string; email: string | null; university: string | null;
  major: string | null; gpa: number | null; graduationYear: number | null; level: string | null;
  skills: string[]; bio: string | null; avgScore: number | null; rating: number; records: number;
  consentUpdatedAt: string | null;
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
  skills?: string[]; bio?: string | null; consent_updated_at?: string | null; scores: { avg: number; count: number }[];
};

function map(r: StudentRow): Student {
  const avg = r.scores[0]?.avg ?? null;
  return {
    id: r.id, externalId: r.external_id, name: r.name, email: r.email ?? null,
    university: r.university ?? null, major: r.major ?? null, gpa: r.gpa ?? null,
    graduationYear: r.graduation_year ?? null, level: r.level ?? null, skills: r.skills ?? [],
    bio: r.bio ?? null, avgScore: avg, rating: computeRating(r.gpa ?? null, avg), records: r.scores[0]?.count ?? 0,
    consentUpdatedAt: r.consent_updated_at ?? null,
  };
}

async function findStudents(match: Record<string, unknown>, session?: ClientSession): Promise<Student[]> {
  await connectDB();
  const query = StudentModel.aggregate<StudentRow>([
    { $match: { ...match, ...sharedStudent } },
    { $lookup: {
      from: "performance", localField: "id", foreignField: "student_id",
      pipeline: [{ $group: { _id: null, avg: { $avg: "$score" }, count: { $sum: 1 } } }],
      as: "scores",
    } },
  ]);
  if (session) query.session(session);
  return (await query).map(map);
}

export async function getStudent(id: number): Promise<Student | null> {
  return (await findStudents({ id }))[0] ?? null;
}
export async function getStudentByExternal(externalId: string, session?: ClientSession): Promise<Student | null> {
  return (await findStudents({ external_id: externalId }, session))[0] ?? null;
}

export async function lockSharedStudent(identity: { id: number } | { external_id: string }, session: ClientSession) {
  // Child-record writers must contend with withdrawal on the same student document.
  return StudentModel.findOneAndUpdate({ ...identity, ...sharedStudent }, {
    $inc: { revision: 1 },
  }, { session, returnDocument: "after" }).select("id").lean();
}

function profileFields(s: StudentInput, now: string) {
  return { name: s.name, email: s.email, university: s.university, major: s.major, gpa: s.gpa,
    graduation_year: s.graduationYear, level: s.level, skills: s.skills, bio: s.bio, updated_at: now };
}

export async function createSharedStudent(externalId: string, profile: StudentInput, session: ClientSession) {
  const id = await nextId("students", session);
  await StudentModel.create([{ id, external_id: externalId, ...profileFields(profile, new Date().toISOString()) }], { session });
  return id;
}

export async function syncStudent(externalId: string, profile: StudentInput | null, event?: ConsentEvent) {
  const now = new Date().toISOString();
  return campusTransaction(async (session) => {
    const existing = await StudentModel.findOne({ external_id: externalId }).session(session).lean();
    const state = consentTransition(existing, event, now);
    if ("error" in state) return { error: state.error } as const;
    const id = existing?.id ?? await nextId("students", session);
    const identity = { id, external_id: externalId };
    const consent = { consent_updated_at: state.consentAt, withdrawn_at: state.withdrawnAt };
    if (state.withdrawnAt) {
      if (existing) {
        await StudentModel.updateOne(identity, {
          $set: { ...consent, updated_at: now }, $inc: { revision: 1 },
          $unset: { name: "", email: "", university: "", major: "", gpa: "", graduation_year: "", level: "", skills: "", bio: "" },
        }, { session });
        const related = { student_id: id };
        await Application.deleteMany(related, { session });
        await Performance.deleteMany(related, { session });
        await Shortlist.deleteMany(related, { session });
        await ProfileView.deleteMany(related, { session });
      } else {
        await StudentModel.create([{ ...identity, ...consent, updated_at: now }], { session });
      }
      return { data: { externalId, consent: false, consentUpdatedAt: state.consentAt, withdrawnAt: state.withdrawnAt } } as const;
    }

    if (!profile) throw new Error("A profile is required to share a student");
    const fields = { ...profileFields(profile, now), ...consent };
    if (existing) {
      await StudentModel.updateOne(identity, { $set: fields, $inc: { revision: 1 } }, { session });
    } else {
      await StudentModel.create([{ ...identity, ...fields }], { session });
    }
    const student = await getStudentByExternal(externalId, session);
    if (!student) throw new Error("Student unavailable after sync");
    return { data: { externalId, consent: true, consentUpdatedAt: state.consentAt, withdrawnAt: null, rating: student.rating } } as const;
  });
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
  return (await StudentModel.distinct("university", { ...sharedStudent, university: { $nin: [null, ""] } })).sort();
}
export function maskName(name: string): string {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
}
export const initials = (name: string) => name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
