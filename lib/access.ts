import mongoose from "mongoose";
import { CompanyModel, ProfileView, connectDB } from "./db";
import { effectivePlan, type Plan } from "./plans";
import { lockSharedStudent } from "./students";

const month = () => new Date().toISOString().slice(0, 7);
export async function viewsUsed(companyId: number): Promise<number> {
  await connectDB();
  return ProfileView.countDocuments({ company_id: companyId, month: month() });
}
export async function consumeView(companyId: number, studentId: number, plan: Plan): Promise<boolean | null> {
  if (plan.id === "none") return false;
  await connectDB();
  const m = month();
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const company = await CompanyModel.findOneAndUpdate({ id: companyId }, { $inc: { revision: 1 } }, { session, new: true }).lean();
      if (!company || company.suspended || company.verification_status !== "approved" || !company.authority_verified_at || !company.email_verified_at) throw new Error("Company not found, suspended or not verified");
      const currentPlan = effectivePlan(company.plan, company.plan_renews_at ?? null);
      if (currentPlan.id === "none") return false;
      if (!await lockSharedStudent({ id: studentId }, session)) return null;
      if (await ProfileView.exists({ company_id: companyId, student_id: studentId, month: m }).session(session)) return true;
      const count = await ProfileView.countDocuments({ company_id: companyId, month: m }).session(session);
      if (currentPlan.views !== -1 && count >= currentPlan.views) return false;
      await ProfileView.create([{ company_id: companyId, student_id: studentId, month: m }], { session });
      return true;
    });
  } finally {
    await session.endSession();
  }
}
export async function hasViewed(companyId: number, studentId: number): Promise<boolean> {
  await connectDB();
  return !!(await ProfileView.exists({ company_id: companyId, student_id: studentId, month: month() }));
}
