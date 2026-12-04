import Link from "next/link";
import { requireCompany } from "@/lib/auth";
import { db } from "@/lib/db";
import { viewsUsed } from "@/lib/access";
import { Empty } from "@/components/ui";

export const metadata = { title: "Overview" };

const one = (sql: string, ...a: number[]) => (db().prepare(sql).get(...a) as { c: number }).c;

export default async function Overview() {
  const c = await requireCompany();
  const open = one("SELECT COUNT(*) c FROM opportunities WHERE company_id=? AND status='open'", c.id);
  const apps = one("SELECT COUNT(*) c FROM applications a JOIN opportunities o ON o.id=a.opportunity_id WHERE o.company_id=?", c.id);
  const short = one("SELECT COUNT(*) c FROM shortlist WHERE company_id=?", c.id);
  const students = one("SELECT COUNT(*) c FROM students");
  const used = viewsUsed(c.id);
  const recent = db().prepare(
    `SELECT a.id, a.status, a.created_at, s.name, s.id sid, o.title FROM applications a
     JOIN students s ON s.id=a.student_id JOIN opportunities o ON o.id=a.opportunity_id
     WHERE o.company_id=? ORDER BY a.id DESC LIMIT 6`,
  ).all(c.id) as { id: number; status: string; created_at: string; name: string; sid: number; title: string }[];
  const stats = [
    ["Open opportunities", open], ["Applications", apps], ["Shortlisted", short], ["Students in network", students],
  ];
  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1">Hello, {c.name}</h1>
        <p className="text-sm text-muted">Here is what is happening across your recruitment pipeline.</p>
      </div>

      {c.plan.id === "none" && (
        <div className="        notice flex flex-wrap items-center justify-between gap-4">
          <div>
                    <p className="font-serif text-2xl tracking-tight">Subscribe to unlock student academics</p>
                    <p className="mt-1 text-sm text-muted">Without a plan you only see anonymised talent previews and cannot publish opportunities.</p>
          </div>
          <Link href="/dashboard/billing" className="btn">View plans</Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(([l, v]) => (
          <div key={l} className="card">
            <p className="topline">{l}</p>
            <p className="mt-2 font-serif text-5xl tracking-[-0.05em]">{v}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <h2 className="mb-4 font-semibold">Recent applications</h2>
          {recent.length === 0 ? <p className="text-sm text-muted">No applications yet. Publish an opportunity to start receiving them from campus apps.</p> : (
            <ul className="divide-y divide-line">
              {recent.map((a) => (
                <li key={a.id} className="flex items-center justify-between py-3 text-sm">
                  <span><Link className="font-semibold hover:text-brand" href={`/dashboard/talent/${a.sid}`}>{a.name}</Link> <span className="text-muted">applied to {a.title}</span></span>
                  <span className="badge capitalize">{a.status}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="card space-y-3">
          <h2 className="font-semibold">Profile views this month</h2>
          <p className="text-3xl font-bold">{used}<span className="text-base font-medium text-muted"> / {c.plan.views === -1 ? "∞" : c.plan.views}</span></p>
          {c.plan.views > 0 && (
            <div className="            h-1.5 overflow-hidden bg-line">
                          <div className="h-full bg-brand" style={{ width: `${Math.min(100, (used / c.plan.views) * 100)}%` }} />
            </div>
          )}
          <Link href="/dashboard/talent" className="btn-ghost w-full">Search talent</Link>
        </div>
      </div>
      {recent.length === 0 && open === 0 && <Empty title="Get started">Post your first opportunity from the Opportunities tab.</Empty>}
    </div>
  );
}
