import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const mocks = {
  mongoose: `export default { startSession: async () => ({ withTransaction: async (fn) => fn(), endSession: async () => {} }) };`,
  "next/navigation": `export function redirect(url) { throw new Error("redirect:" + url); }`,
  "next/cache": `export function revalidatePath() {}`,
  "next/headers": `export const headers = async () => new Headers();`,
  "@/lib/db": `
    export const CompanyModel = { updateOne: async (_, update) => { globalThis.paymentTest.plan = update.$set; return { matchedCount: 1 }; } };
    export const Payment = { create: async (records) => { globalThis.paymentTest.records.push(...records); } };
    export const nextId = async () => 1;
    export const Application = {}, OpportunityModel = {}, Shortlist = {}, User = {};
    export const connectDB = async () => {}, isDuplicateKey = () => false;
  `,
  "@/lib/auth": `
    export const requireCompany = async () => ({ id: 3 });
    export const createSession = async () => {}, destroySession = async () => {}, hashPassword = () => "",
      loginAllowed = async () => true, recordLogin = async () => {}, requireAccount = async () => ({}), verifyPassword = () => true;
  `,
  "@/lib/applications": `export const changeApplicationStatus = async () => {};`,
  "@/lib/plans": `export const PLANS = { starter: { price: 240 } }; export const effectivePlan = () => ({});`,
  "@/lib/opportunities": `export const APP_STATUSES = [], MODES = [], TYPES = [];`,
  "@/lib/opportunity-filters": `export const COMPENSATION = [], EXPERIENCE = [];`,
  "@/lib/verification": `export const tpinNumber = () => "";`,
  "@/lib/countries": `export const countryName = () => "";`,
  "@/lib/students": `export const lockSharedStudent = async () => true;`,
  "@/lib/company-email": `export const issueCompanyEmailVerification = async () => {}, verifyCompanyEmail = async () => true;`,
};
registerHooks({
  resolve(specifier, context, next) {
    if (context.parentURL?.endsWith("/app/actions.ts") && mocks[specifier]) {
      return { url: `data:text/javascript,${encodeURIComponent(mocks[specifier])}`, shortCircuit: true };
    }
    return next(specifier, context);
  },
});
const { subscribe } = await import("../app/actions.ts");

test("plan activation records a simulated payment rather than a real charge", async () => {
  globalThis.paymentTest = { records: [] };
  const form = new FormData();
  form.set("plan", "starter");
  await assert.rejects(subscribe(form), /redirect:\/dashboard\/billing\?subscribed=1/);
  assert.equal(globalThis.paymentTest.plan.plan, "starter");
  assert.deepEqual(globalThis.paymentTest.records.map(({ plan, amount, payment_mode }) => ({ plan, amount, payment_mode })), [
    { plan: "starter", amount: 240, payment_mode: "simulated" },
  ]);
});

test("invalid plans cannot activate a simulated subscription", async () => {
  globalThis.paymentTest = { records: [] };
  const form = new FormData();
  form.set("plan", "unknown");
  await assert.rejects(subscribe(form), /Invalid plan/);
  assert.deepEqual(globalThis.paymentTest.records, []);
});
