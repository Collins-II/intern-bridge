import Link from "next/link";
import { requireCompany } from "@/lib/auth";
import { Shortlist as ShortlistModel } from "@/lib/db";
import { getStudent, initials, maskName } from "@/lib/students";
import { Avatar, Empty, Rating } from "@/components/ui";

export const metadata = { title: "Shortlist" };

export default async function Shortlist() {
  const c = await requireCompany();
  const ids = await ShortlistModel.find({ company_id: c.id }).sort({ created_at: -1 }).lean();
  const students = (await Promise.all(ids.map((r) => getStudent(r.student_id ?? 0)))).filter((s) => !!s);
  return (
    <div className="space-y-6">
      <div><h1 className="h1">Shortlist</h1><p className="text-sm text-muted">Candidates you are tracking.</p></div>
      {students.length === 0 ? <Empty title="Nobody shortlisted yet">Open a student profile and add them to your shortlist.</Empty> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {students.map((s) => (
            <Link key={s.id} href={`/dashboard/talent/${s.id}`} className="card flex items-center gap-3 transition hover:border-brand">
              <Avatar text={initials(s.name)} />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.plan.id === "none" ? maskName(s.name) : s.name}</p>
                <p className="truncate text-xs text-muted">{s.major} · {s.university}</p>
              </div>
              <Rating value={s.rating} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
