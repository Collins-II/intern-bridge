import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCompany } from "@/lib/auth";
import { Shortlist } from "@/lib/db";
import { consumeView, viewsUsed } from "@/lib/access";
import { getPerformance, getStudent, initials, maskName } from "@/lib/students";
import { toggleShortlist } from "@/app/actions";
import { Avatar, Rating } from "@/components/ui";

export const metadata = { title: "Student profile" };

export default async function StudentProfile({ params }: { params: Promise<{ id: string }> }) {
  const c = await requireCompany();
  const s = await getStudent(Number((await params).id));
  if (!s) notFound();

  const granted = await consumeView(c.id, s.id, c.plan);
  if (granted === null) notFound();
  const perf = granted && c.plan.performance ? await getPerformance(s.id) : [];
  const saved = !!(await Shortlist.exists({ company_id: c.id, student_id: s.id }));
  const used = granted ? await viewsUsed(c.id) : 0;
  const reason = c.plan.id === "none"
    ? "Subscribe to a plan to view full academic profiles."
    : `You have used all ${c.plan.views} profile views for this month. Upgrade to view more.`;

  return (
    <div className="max-w-4xl space-y-6">
      <Link href="/dashboard/talent" className="text-sm text-muted hover:text-foreground">← Talent search</Link>
      <div className="card flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar text={initials(s.name)} />
          <div>
            <h1 className="text-xl font-bold">{granted ? s.name : maskName(s.name)}</h1>
            <p className="text-sm text-muted">{s.major} · {s.university}{s.graduationYear ? ` · Class of ${s.graduationYear}` : ""}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <Rating value={s.rating} />
          <form action={toggleShortlist}>
            <input type="hidden" name="studentId" value={s.id} />
            <button className={saved ? "btn-ghost" : "btn"}>{saved ? "Remove from shortlist" : "Add to shortlist"}</button>
          </form>
        </div>
      </div>

      {!granted ? (
        <div className="        notice space-y-3">
                  <p className="font-serif text-2xl tracking-tight">Full profile locked</p>
                  <p className="text-sm text-muted">{reason}</p>
          <Link href="/dashboard/billing" className="btn">View plans</Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card"><p className="text-sm text-muted">GPA</p><p className="text-2xl font-bold">{s.gpa?.toFixed(2) ?? "—"}<span className="text-sm font-medium text-muted"> / 4.0</span></p></div>
            <div className="card"><p className="text-sm text-muted">Average assessed score</p><p className="text-2xl font-bold">{s.avgScore ? Math.round(s.avgScore) : "—"}<span className="text-sm font-medium text-muted"> / 100</span></p></div>
            <div className="card"><p className="text-sm text-muted">Performance records</p><p className="text-2xl font-bold">{s.records}</p></div>
          </div>
          <div className="card space-y-3">
            <h2 className="font-semibold">About</h2>
            <p className="text-sm leading-relaxed">{s.bio || "No bio provided."}</p>
            <div className="flex flex-wrap gap-1.5">{s.skills.map((k) => <span key={k} className="badge-brand">{k}</span>)}</div>
            {c.plan.contact ? <p className="text-sm"><span className="text-muted">Contact: </span>{s.email ?? "—"}</p>
              : <p className="text-xs text-muted">Contact details are available on Growth and Enterprise plans.</p>}
          </div>
          <div className="card space-y-3">
            <h2 className="font-semibold">Performance history</h2>
            {!c.plan.performance ? <p className="text-sm text-muted">Detailed performance history is available on Growth and Enterprise plans. <Link className="font-semibold text-brand" href="/dashboard/billing">Upgrade</Link></p>
              : perf.length === 0 ? <p className="text-sm text-muted">No records yet.</p> : (
                <ul className="divide-y divide-line">
                  {perf.map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span><span className="font-medium">{p.title}</span> <span className="badge ml-2 capitalize">{p.kind}</span>{p.note && <span className="block text-xs text-muted">{p.note}</span>}</span>
                      <span className="flex w-40 items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden bg-line"><span className="block h-full bg-brand" style={{ width: `${p.score}%` }} /></span>
                        <span className="w-8 text-right font-semibold">{Math.round(p.score)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
          </div>
          <p className="text-xs text-muted">Views this month: {used} / {c.plan.views === -1 ? "unlimited" : c.plan.views}</p>
        </>
      )}
    </div>
  );
}
