import { requireCompany } from "@/lib/auth";
import { ApplicantsTable } from "@/components/applicants";

export const metadata = { title: "Applications" };

export default async function Applications() {
  const c = await requireCompany();
  return (
    <div className="space-y-6">
      <div><h1 className="h1">Applications</h1><p className="text-sm text-muted">Everyone who applied to your opportunities via campus apps.</p></div>
      <ApplicantsTable companyId={c.id} />
    </div>
  );
}
