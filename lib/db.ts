import mongoose, { Schema, type ClientSession } from "mongoose";
import { configureDns } from "./dns.mjs";

const now = () => new Date().toISOString();
const options = { versionKey: false, autoIndex: false } as const;
const id = { type: Number, required: true, unique: true };
const date = { type: String, default: now };

const userSchema = new Schema({ id, email: { type: String, required: true, unique: true }, password_hash: { type: String, required: true }, email_verified_at: Date, created_at: date }, options);
const sessionSchema = new Schema({ token_hash: { type: String, required: true, unique: true }, user_id: { type: Number, required: true }, expires_at: { type: Date, required: true } }, options);
sessionSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });
const companySchema = new Schema({ id, user_id: { type: Number, required: true, unique: true }, name: String, industry: String, website: String, size: String, country: String, description: String, tpin: String, email_verified_at: Date, authority_verified_at: Date, verification_status: String, verification_revision: { type: Number, default: 0 }, plan: { type: String, default: "none" }, plan_renews_at: String, suspended: { type: Boolean, default: false }, created_at: date, revision: { type: Number, default: 0 } }, options);
const emailVerificationTokenSchema = new Schema({
  token_hash: { type: String, required: true, unique: true },
  user_id: { type: Number, required: true },
  email: { type: String, required: true },
  expires_at: { type: Date, required: true },
}, options);
emailVerificationTokenSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });
const paymentSchema = new Schema({ id, company_id: Number, plan: String, amount: Number, payment_mode: String, created_at: date }, options);
const studentSchema = new Schema({ id, external_id: { type: String, required: true, unique: true }, name: String, email: String, university: String, major: String, gpa: Number, graduation_year: Number, level: String, skills: { type: [String], default: undefined }, bio: String, updated_at: date, consent_updated_at: String, withdrawn_at: String, revision: Number }, options);
const performanceSchema = new Schema({ id, student_id: Number, kind: String, title: String, score: Number, note: String, created_at: date }, options);
performanceSchema.index({ student_id: 1, kind: 1, title: 1 }, { unique: true });
const opportunitySchema = new Schema({ id, company_id: Number, title: String, description: String, location: String, work_mode: String, type: String, stipend: String, compensation: String, experience: String, skills: { type: [String], default: [] }, deadline: String, status: String, created_at: date, last_activity_at: String, last_response_at: String }, options);
opportunitySchema.index({ company_id: 1, status: 1 });
const opportunityReportSchema = new Schema({ opportunity_id: { type: Number, required: true }, report_id: { type: String, required: true }, reason: { type: String, required: true }, created_at: date }, options);
opportunityReportSchema.index({ opportunity_id: 1, report_id: 1 }, { unique: true });
const applicationSchema = new Schema({ id, opportunity_id: Number, student_id: Number, cover_note: String, status: { type: String, default: "applied" }, created_at: date, updated_at: String }, options);
applicationSchema.index({ opportunity_id: 1, student_id: 1 }, { unique: true });
applicationSchema.index({ student_id: 1, id: -1 });
const shortlistSchema = new Schema({ company_id: Number, student_id: Number, created_at: date }, options);
shortlistSchema.index({ company_id: 1, student_id: 1 }, { unique: true });
shortlistSchema.index({ student_id: 1 });
const viewSchema = new Schema({ company_id: Number, student_id: Number, month: String }, options);
viewSchema.index({ company_id: 1, student_id: 1, month: 1 }, { unique: true });
viewSchema.index({ student_id: 1 });
const counterSchema = new Schema({ _id: String, value: Number }, options);
const attemptSchema = new Schema({ _id: String, count: Number, expires_at: Date }, options);
attemptSchema.index({ expires_at: 1 }, { expireAfterSeconds: 0 });

function model<T>(name: string, schema: Schema<T>, collection: string) {
  return (mongoose.models[name] as mongoose.Model<T> | undefined) ?? mongoose.model<T>(name, schema, collection);
}

export const User = model("User", userSchema, "users");
export const Session = model("Session", sessionSchema, "sessions");
export const CompanyModel = model("Company", companySchema, "companies");
export const Payment = model("Payment", paymentSchema, "payments");
export const StudentModel = model("Student", studentSchema, "students");
export const Performance = model("Performance", performanceSchema, "performance");
export const OpportunityModel = model("Opportunity", opportunitySchema, "opportunities");
export const OpportunityReport = model("OpportunityReport", opportunityReportSchema, "opportunity_reports");
export const Application = model("Application", applicationSchema, "applications");
export const Shortlist = model("Shortlist", shortlistSchema, "shortlist");
export const ProfileView = model("ProfileView", viewSchema, "profile_views");
export const Counter = model("Counter", counterSchema, "counters");
export const LoginAttempt = model("LoginAttempt", attemptSchema, "login_attempts");
export const CompanyEmailVerificationToken = model(
  "CompanyEmailVerificationToken",
  emailVerificationTokenSchema,
  "company_email_verification_tokens",
);

const models = [User, Session, CompanyModel, Payment, StudentModel, Performance, OpportunityModel, OpportunityReport, Application, Shortlist, ProfileView, Counter, LoginAttempt, CompanyEmailVerificationToken];
const globalCache = globalThis as typeof globalThis & { mongooseConnection?: Promise<typeof mongoose> };

export async function connectDB() {
  if (!globalCache.mongooseConnection) {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MONGODB_URI is required");
    configureDns();
    globalCache.mongooseConnection = mongoose.connect(uri, {
      dbName: process.env.MONGODB_DB || undefined,
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 10000,
      autoIndex: false,
    }).then(async (connection) => {
      const database = connection.connection.db;
      if (!database) throw new Error("MongoDB connection unavailable");
      const migration = await database.collection<{ _id: string; status: string }>("_migration").findOne({ _id: "sqlite-import" });
      if (migration && migration.status !== "complete") throw new Error("SQLite import is incomplete; do not start the app against this database");
      await Promise.all(models.map((m) => m.createIndexes()));
      return connection;
    }).catch((error: unknown) => {
      globalCache.mongooseConnection = undefined;
      throw error;
    });
  }
  return globalCache.mongooseConnection;
}

export async function nextId(collection: string, session?: ClientSession): Promise<number> {
  const counter = await Counter.findOneAndUpdate(
    { _id: collection }, { $inc: { value: 1 } }, { upsert: true, returnDocument: "after", session },
  ).lean();
  if (!counter?.value) throw new Error(`Could not allocate ${collection} ID`);
  return counter.value;
}

export function isDuplicateKey(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}

export async function campusTransaction<T>(work: (session: ClientSession) => Promise<T>): Promise<T> {
  const db = await connectDB();
  const session = await db.startSession();
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        return await session.withTransaction(() => work(session));
      } catch (error) {
        // A concurrent first insert (including a counter upsert) can fail without a transient label.
        if (!isDuplicateKey(error) || attempt >= 2) throw error;
      }
    }
  } finally {
    await session.endSession();
  }
}
