export type PlanId = "none" | "starter" | "growth" | "enterprise";

export interface Plan {
  id: PlanId;
  name: string;
  price: number;
  views: number; // monthly full-profile views, -1 = unlimited
  opportunities: number; // concurrently open opportunities, -1 = unlimited
  performance: boolean; // detailed performance records
  contact: boolean; // student contact details
  features: string[];
}

export const PLANS: Record<PlanId, Plan> = {
  none: { id: "none", name: "No plan", price: 0, views: 0, opportunities: 0, performance: false, contact: false, features: [] },
  starter: {
    id: "starter", name: "Starter", price: 240, views: 25, opportunities: 3, performance: false, contact: false,
    features: ["25 full profile views / month", "3 open opportunities", "GPA, skills & ratings", "Applicant management"],
  },
  growth: {
    id: "growth", name: "Growth", price: 549, views: 150, opportunities: 15, performance: true, contact: true,
    features: ["150 full profile views / month", "15 open opportunities", "Detailed performance history", "Student contact details", "Shortlists"],
  },
  enterprise: {
    id: "enterprise", name: "Enterprise", price: 1649, views: -1, opportunities: -1, performance: true, contact: true,
    features: ["Unlimited profile views", "Unlimited opportunities", "Detailed performance history", "Student contact details", "Priority support"],
  },
};

export const PAID_PLANS: Plan[] = [PLANS.starter, PLANS.growth, PLANS.enterprise];

export function isActive(plan: string, renewsAt: string | null): boolean {
  return plan !== "none" && !!renewsAt && new Date(renewsAt.replace(" ", "T") + "Z") > new Date();
}

export function effectivePlan(plan: string, renewsAt: string | null): Plan {
  return isActive(plan, renewsAt) ? (PLANS[plan as PlanId] ?? PLANS.none) : PLANS.none;
}
