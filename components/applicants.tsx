import Link from "next/link";
import { db } from "@/lib/db";
import { computeRating } from "@/lib/students";
import { APP_STATUSES } from "@/lib/opportunities";
import { setApplicationStatus } from "@/app/actions";
import { Empty, Rating } from "./ui";

interface Row { id: number; status: string; created_at: string; sid: number; name: string; university: string | null; gpa: number | null; avg: number | null; title: string; cover_note: string | null }

export function ApplicantsTable({ companyId, opportunityId }: { companyId: number; opportunityId?: number }) {
  const rows = db().prepare(
    `SELECT a.id, a.status, a.created_at, a.cover_note, s.id sid, s.name, s.university, s.gpa, o.title,
       (SELECT AVG(score) FROM performance p WHERE p.student_id = s.id) avg
     FROM applications a JOIN students s ON s.id = a.student_id JOIN opportunities o ON o.id = a.opportunity_id
     WHERE o.company_id = ? ${opportunityId ? "AND o.id = ?" : ""} ORDER BY a.id DESC`,
  ).all(...(opportunityId ? [companyId, opportunityId] : [companyId])) as unknown as Row[];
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
