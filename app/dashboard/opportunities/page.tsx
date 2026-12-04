import Link from "next/link";
import { requireCompany } from "@/lib/auth";
import { listForCompany } from "@/lib/opportunities";
import { Empty } from "@/components/ui";

export const metadata = { title: "Opportunities" };

const tone = { open: "badge-ok", draft: "badge-warn", closed: "badge" } as Record<string, string>;

export default async function Opportunities() {
  const c = await requireCompany();
  const list = await listForCompany(c.id);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="h1">Opportunities</h1>
          <p className="text-sm text-muted">Open roles are published to every connected campus app.</p></div>
        <Link href="/dashboard/opportunities/new" className="btn">New opportunity</Link>
      </div>
      {list.length === 0 ? <Empty title="No opportunities yet">Create your first internship to reach students.</Empty> : (
        <div className="grid gap-4">
          {list.map((o) => (
            <Link key={o.id} href={`/dashboard/opportunities/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 transition hover:border-brand">
              <div>
                <p className="font-semibold">{o.title}</p>
                <p className="text-sm text-muted capitalize">{o.type} · {o.workMode}{o.location ? ` · ${o.location}` : ""}{o.deadline ? ` · closes ${o.deadline}` : ""}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted">{o.applicants} applicant{o.applicants === 1 ? "" : "s"}</span>
                <span className={`${tone[o.status]} capitalize`}>{o.status}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
