import Link from "next/link";
import { Application, OpportunityModel } from "@/lib/db";
import { getStudent } from "@/lib/students";
import { computeRating } from "@/lib/students";
import { APP_STATUSES } from "@/lib/opportunities";
import { setApplicationStatus } from "@/app/actions";
import { Empty, Rating } from "./ui";

export async function ApplicantsTable({ companyId, opportunityId }: { companyId: number; opportunityId?: number }) {
  const opportunities = await OpportunityModel.find({ company_id: companyId, ...(opportunityId ? { id: opportunityId } : {}) }).lean();
  const applications = await Application.find({ opportunity_id: { $in: opportunities.map((o) => o.id) } }).sort({ id: -1 }).lean();
  const rows = (await Promise.all(applications.map(async (a) => {
    const s = await getStudent(a.student_id ?? 0);
    const o = opportunities.find((item) => item.id === a.opportunity_id);
    return s && o ? { id: a.id, status: a.status, sid: s.id, name: s.name, university: s.university,
      gpa: s.gpa, avg: s.avgScore, title: o.title, cover_note: a.cover_note } : null;
  }))).filter((r) => r !== null);
  if (!rows.length) return <Empty title="No applications yet">Students apply through connected campus apps.</Empty>;
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-xs uppercase text-muted">
          <tr><th className="p-4">Candidate</th>{!opportunityId && <th className="p-4">Role</th>}<th className="p-4">Rating</th><th className="p-4">Status</th></tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="p-4">
                <Link href={`/dashboard/talent/${r.sid}`} className="font-semibold hover:text-brand">{r.name}</Link>
                <p className="text-xs text-muted">{r.university}</p>
                {r.cover_note && <p className="mt-1 max-w-xs truncate text-xs text-muted" title={r.cover_note}>“{r.cover_note}”</p>}
              </td>
              {!opportunityId && <td className="p-4">{r.title}</td>}
              <td className="p-4"><Rating value={computeRating(r.gpa, r.avg)} /></td>
              <td className="p-4">
                <form action={setApplicationStatus} className="flex gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <select name="status" defaultValue={r.status} className="input w-auto py-1.5 capitalize" aria-label="Status">
                    {APP_STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                  <button className="btn-ghost py-1.5">Update</button>
                </form>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
