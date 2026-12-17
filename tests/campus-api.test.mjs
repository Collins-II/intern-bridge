import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { registerHooks } from "node:module";
import test from "node:test";
import mongoose from "mongoose";
import { consentTimestamp, consentTransition, parseConsent } from "../lib/student-consent.ts";

const root = new URL("../", import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) return next(new URL(`${specifier.slice(2)}.ts`, root).href, context);
    if (context.parentURL?.startsWith(new URL("lib/", root).href) && /^\.\/[\w-]+$/.test(specifier)) {
      return next(`${specifier}.ts`, context);
    }
    return next(specifier, context);
  },
});

const [applications, application, students, performance, opportunity, opportunityList, reports, db, { changeApplicationStatus }] = await Promise.all([
  import("../app/api/v1/applications/route.ts"),
  import("../app/api/v1/applications/[id]/route.ts"),
  import("../app/api/v1/students/[externalId]/route.ts"),
  import("../app/api/v1/students/[externalId]/performance/route.ts"),
  import("../app/api/v1/opportunities/[id]/route.ts"),
  import("../app/api/v1/opportunities/route.ts"),
  import("../app/api/v1/opportunities/[id]/reports/route.ts"),
  import("../lib/db.ts"),
  import("../lib/applications.ts"),
]);
const { readiness } = await import("../lib/readiness.mjs");

const key = randomUUID();
process.env.CAMPUS_API_KEY = key;
const context = (params) => ({ params: Promise.resolve(params) });
const request = (path, method, data, auth = key) => new Request(`http://localhost/api/v1/${path}`, {
  method, headers: { "x-api-key": auth, "content-type": "application/json" },
  ...(data === undefined ? {} : { body: JSON.stringify(data) }),
});
const data = async (response, status) => {
  const b = await response.json();
  assert.equal(response.status, status, JSON.stringify(b));
  return b.data;
};

test("withdrawal wins ties, blocks implicit re-sharing, and requires a newer explicit grant", () => {
  const newer = "2024-01-03T00:00:00.000Z";
  const at = "2024-01-02T00:00:00.000Z";
  const older = "2024-01-01T00:00:00.000Z";
  const withdrawn = { consent_updated_at: at, withdrawn_at: at };
  for (const event of [undefined, { granted: true }, { granted: true, at }, { granted: true, at: older }]) {
    assert.match(consentTransition(withdrawn, event, newer).error, /withdrawn/);
  }
  assert.deepEqual(consentTransition(withdrawn, { granted: true, at: newer }, newer), { consentAt: newer, withdrawnAt: null });
  assert.equal(consentTransition({ consent_updated_at: at }, { granted: false, at }, newer).withdrawnAt, at);
  assert.equal(consentTransition(withdrawn, { granted: false }, newer).withdrawnAt, at);
  assert.match(consentTransition({ consent_updated_at: newer }, { granted: false, at }, newer).error, /predates/);
  assert.equal(consentTransition({ consent_updated_at: at }, undefined, newer).consentAt, at);
  assert.equal(consentTimestamp("2024-01-02T00:00:00Z"), at);
  assert.equal(consentTimestamp("2024-02-31T00:00:00Z"), null);
  assert.match(parseConsent({ consent: "false" }), /boolean/);
});

test("readiness returns only database availability and retains failures for logging", async () => {
  assert.deepEqual(await readiness(async () => {}), {
    status: 200,
    body: { status: "ok", checks: { database: "ok" } },
    error: null,
  });
  const failure = new Error("private connection detail");
  const unavailable = await readiness(async () => { throw failure; });
  assert.equal(unavailable.status, 503);
  assert.deepEqual(unavailable.body, {
    status: "unavailable",
    checks: { database: "unavailable" },
  });
  assert.equal(unavailable.error, failure);
});

test("new campus routes reject unauthorized or invalid identifiers before touching MongoDB", async () => {
  assert.equal((await students.DELETE(request("students/s", "DELETE", undefined, "wrong"), context({ externalId: "s" }))).status, 401);
  assert.equal((await application.GET(request("applications/1?studentId=s", "GET", undefined, "wrong"), context({ id: "1" }))).status, 401);
  assert.equal((await reports.POST(request("opportunities/1/reports", "POST", {}, "wrong"), context({ id: "1" }))).status, 401);
  assert.equal((await application.GET(request("applications/no?studentId=s", "GET"), context({ id: "no" }))).status, 422);
  assert.equal((await opportunityList.GET(request("opportunities?before=0", "GET"))).status, 400);
  assert.equal((await applications.POST(request("applications", "POST", { studentId: "x".repeat(101), opportunityId: 1 }))).status, 422);
  assert.equal((await reports.POST(request("opportunities/1/reports", "POST", { reportId: "student-id", reason: "scam" }), context({ id: "1" }))).status, 422);
});

test("campus API persists receipts, responses, reports and withdrawals", { skip: !process.env.TEST_MONGODB_URI }, async (t) => {
  process.env.MONGODB_URI = process.env.TEST_MONGODB_URI;
  const testDatabase = `it_${randomUUID().replaceAll("-", "")}`;
  process.env.MONGODB_DB = testDatabase;
  t.after(async () => {
    try {
      if (mongoose.connection.readyState === 1) {
        if (mongoose.connection.name !== testDatabase) throw new Error("Refusing to clean up an unexpected database");
        const allowed = new Set(mongoose.modelNames().map((name) => mongoose.model(name).collection.name));
        const collections = await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray();
        if (collections.some(({ name }) => !allowed.has(name))) throw new Error("Unexpected collection in test database; manual cleanup required");
        for (const { name } of collections) await mongoose.connection.db.dropCollection(name);
      }
    } finally { await mongoose.disconnect(); }
  });
  await db.connectDB();
  await db.CompanyModel.create({ id: 1, user_id: 1, name: "Company", verification_status: "approved", authority_verified_at: new Date(), email_verified_at: new Date(), plan: "growth", plan_renews_at: "2099-01-01 00:00:00" });
  await db.OpportunityModel.create({ id: 1, company_id: 1, title: "Opportunity", status: "open", stipend: "paid" });
  const opp = context({ id: "1" });
  const student = context({ externalId: "alumni-1" });
  const post = (value) => applications.POST(request("applications", "POST", value));
  const identity = { opportunityId: 1, studentId: "alumni-1" };
  const input = { ...identity, student: { name: "Student", email: "student@example.test" }, coverNote: "private" };
  await db.CompanyModel.updateOne({ id: 1 }, { $unset: { authority_verified_at: 1 } });
  assert.equal((await opportunity.GET(request("opportunities/1", "GET"), opp)).status, 404);
  assert.equal((await post(input)).status, 404);
  assert.equal(await db.StudentModel.exists({ external_id: "alumni-1" }), null);
  await db.CompanyModel.updateOne({ id: 1 }, { $set: { authority_verified_at: new Date() } });
  assert.equal((await post({ ...input, studentId: "missing", opportunityId: 2 })).status, 404);
  assert.equal(await db.StudentModel.exists({ external_id: "missing" }), null);
  const preemptive = context({ externalId: "not-yet-synced" });
  const declined = await data(await students.PUT(request("students/not-yet-synced", "PUT", { consent: false, name: "Do not retain" }), preemptive), 200);
  assert.equal(declined.consent, false);
  assert.equal((await post({ ...input, studentId: "not-yet-synced" })).status, 409);
  assert.equal((await db.StudentModel.findOne({ external_id: "not-yet-synced" }).lean()).name, undefined);

  const submissions = await Promise.all([post(input), post(input)]);
  assert.deepEqual(submissions.map((r) => r.status).sort(), [200, 201]);
  const receipts = await Promise.all(submissions.map((r) => data(r, r.status)));
  assert.deepEqual(receipts[0], receipts[1]);
  const [receipt] = receipts;
  const getReceipt = (studentId) => application.GET(request(`applications/${receipt.id}?studentId=${studentId}`, "GET"), context({ id: String(receipt.id) }));
  const getListing = () => opportunity.GET(request("opportunities/1", "GET"), opp);
  assert.equal((await getReceipt("wrong-student")).status, 404);
  assert.equal((await data(await getListing(), 200)).lastResponseAt, null);
  await db.campusTransaction((session) => changeApplicationStatus(receipt.id, 1, "interview", session));
  const updated = await data(await getReceipt(identity.studentId), 200);
  assert.equal(updated.status, "interview");
  assert.equal((await data(await getListing(), 200)).lastResponseAt, updated.updatedAt);
  await db.campusTransaction((session) => changeApplicationStatus(receipt.id, 1, "interview", session));
  assert.equal((await data(await getReceipt(identity.studentId), 200)).updatedAt, updated.updatedAt);

  const reportId = randomUUID();
  const report = (reason) => reports.POST(request("opportunities/1/reports", "POST", { reportId, reason }), opp);
  const originalReport = await data(await report("misleading"), 201);
  assert.equal((await report("scam")).status, 409);
  await db.OpportunityModel.updateOne({ id: 1 }, { $set: { status: "closed" } });
  assert.deepEqual(await data(await report("misleading"), 200), originalReport);
  assert.equal((await data(await post(identity), 200)).status, "interview");

  const perf = () => performance.POST(request("students/alumni-1/performance", "POST", { kind: "course", title: "Course", score: 90 }), student);
  await data(await perf(), 201);
  const { id: studentId } = await db.StudentModel.findOne({ external_id: identity.studentId }).lean();
  await db.Shortlist.create({ student_id: studentId, company_id: 1 });
  await db.ProfileView.create({ student_id: studentId, company_id: 1, month: "2026-01" });
  const withdrawnAt = new Date(Date.now() - 1000).toISOString();
  const remove = () => students.DELETE(request(`students/alumni-1?consentUpdatedAt=${withdrawnAt}`, "DELETE"), student);
  const [withdrawal, concurrentPerf] = await Promise.all([remove(), perf()]);
  assert.ok([201, 404].includes(concurrentPerf.status));
  assert.deepEqual(await data(withdrawal, 200), await data(await remove(), 200));
  for (const model of [db.Application, db.Performance, db.Shortlist, db.ProfileView]) {
    assert.equal(await model.exists({ student_id: studentId }), null);
  }
  const tombstone = await db.StudentModel.findOne({ id: studentId }).lean();
  assert.equal(tombstone.withdrawn_at, withdrawnAt);
  assert.equal(tombstone.name, undefined);
  assert.equal(tombstone.email, undefined);
  assert.equal((await getReceipt(identity.studentId)).status, 404);
  assert.equal((await post(input)).status, 409);
  const sync = (profile) => students.PUT(request("students/alumni-1", "PUT", profile), student);
  assert.equal((await sync(input.student)).status, 409);
  assert.equal((await sync({ ...input.student, consent: true, consentUpdatedAt: withdrawnAt })).status, 409);
  const granted = await data(await sync({ ...input.student, consent: true, consentUpdatedAt: new Date().toISOString() }), 200);
  assert.equal(granted.consent, true);
  assert.equal((await remove()).status, 409);
  assert.deepEqual(await data(await applications.GET(request("applications?studentId=alumni-1", "GET")), 200), []);
  await db.OpportunityModel.create([
    { id: 2, company_id: 1, title: "Older", status: "open" },
    { id: 3, company_id: 1, title: "Newer", status: "open" },
  ]);
  const first = await (await opportunityList.GET(request("opportunities?page=1&limit=1", "GET"))).json();
  assert.equal(first.meta.cursorVersion, 1);
  assert.deepEqual(first.data.map((item) => item.id), [3]);
  await db.OpportunityModel.create({ id: 4, company_id: 1, title: "Added during scan", status: "open" });
  const next = await (await opportunityList.GET(request("opportunities?page=1&limit=1&before=3", "GET"))).json();
  assert.deepEqual(next.data.map((item) => item.id), [2]);
});
