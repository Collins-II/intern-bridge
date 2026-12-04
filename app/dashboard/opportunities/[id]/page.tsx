import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/auth";
import { getForCompany } from "@/lib/opportunities";
import { OpportunityForm } from "@/components/opportunity-form";
import { ApplicantsTable } from "@/components/applicants";
import { deleteOpportunity } from "@/app/actions";

export const metadata = { title: "Edit opportunity" };

export default async function EditOpportunity({ params }: { params: Promise<{ id: string }> }) {
  const c = await requireCompany();
  const o = await getForCompany(c.id, Number((await params).id));
  if (!o) notFound();
  return (
    <div className="max-w-4xl space-y-8">
      <Link href="/dashboard/opportunities" className="text-sm text-muted hover:text-foreground">← Opportunities</Link>
      <div className="flex items-center justify-between">
        <h1 className="h1">{o.title}</h1>
        <form action={deleteOpportunity}><input type="hidden" name="id" value={o.id} /><button className="btn-danger">Delete</button></form>
      </div>
      <OpportunityForm o={o} />
      <section className="space-y-3">
        <h2 className="font-semibold">Applicants ({o.applicants})</h2>
        <ApplicantsTable companyId={c.id} opportunityId={o.id} />
      </section>
    </div>
  );
}
