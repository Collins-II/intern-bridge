import Link from "next/link";
import { OpportunityForm } from "@/components/opportunity-form";

export const metadata = { title: "New opportunity" };

export default function NewOpportunity() {
  return (
    <div className="max-w-3xl space-y-6">
      <Link href="/dashboard/opportunities" className="text-sm text-muted hover:text-foreground">← Opportunities</Link>
      <h1 className="h1">New opportunity</h1>
      <OpportunityForm />
    </div>
  );
}
