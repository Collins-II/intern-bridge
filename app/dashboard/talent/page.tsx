import Link from "next/link";
import { requireCompany } from "@/lib/auth";
import { PAGE_SIZE, initials, maskName, searchStudents, universities } from "@/lib/students";
import { Avatar, Empty, Rating } from "@/components/ui";

export const metadata = { title: "Talent search" };

type SP = Record<string, string | string[] | undefined>;
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function Talent({ searchParams }: { searchParams: Promise<SP> }) {
  const c = await requireCompany();
  const sp = await searchParams;
  const f = {
    q: first(sp.q).slice(0, 100), university: first(sp.university), major: first(sp.major).slice(0, 100),
    minGpa: Number(first(sp.minGpa)) || undefined, minRating: Number(first(sp.minRating)) || undefined,
    year: Number(first(sp.year)) || undefined, sort: (["rating", "gpa", "recent"].includes(first(sp.sort)) ? first(sp.sort) : "rating") as "rating" | "gpa" | "recent",
    page: Math.max(1, Number(first(sp.page)) || 1),
  };
  const [{ items, total }, schools] = await Promise.all([searchStudents(f), universities()]);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const anon = c.plan.id === "none";
  const qs = (p: number) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries(f)) if (v && k !== "page") u.set(k, String(v));
    u.set("page", String(p));
    return `?${u}`;
  };

  return (
    <div className="space-y-6">
      <div><h1 className="h1">Talent search</h1><p className="text-sm text-muted">{total} student{total === 1 ? "" : "s"} matched, ranked by performance rating.</p></div>

      {anon && (
        <div className="notice flex flex-wrap items-center justify-between gap-3 text-sm">
          <span>Preview mode: names are shortened and academics are hidden.</span>
          <Link href="/dashboard/billing" className="btn">Subscribe to unlock</Link>
        </div>
      )}

      <form className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <input name="q" defaultValue={f.q} placeholder="Name, skill or major" className="input lg:col-span-2" aria-label="Search" />
        <select name="university" defaultValue={f.university} className="input" aria-label="University">
          <option value="">All universities</option>{schools.map((u) => <option key={u}>{u}</option>)}
        </select>
        <input name="major" defaultValue={f.major} placeholder="Major" className="input" aria-label="Major" />
        <input name="minGpa" type="number" step="0.1" min="0" max="4" defaultValue={f.minGpa} placeholder="Min GPA (0-4)" className="input" aria-label="Minimum GPA" />
        <input name="minRating" type="number" step="0.5" min="0" max="5" defaultValue={f.minRating} placeholder="Min rating (0-5)" className="input" aria-label="Minimum rating" />
        <select name="sort" defaultValue={f.sort} className="input" aria-label="Sort">
          <option value="rating">Top rated</option><option value="gpa">Highest GPA</option><option value="recent">Newest</option>
        </select>
        <button className="btn">Apply filters</button>
      </form>

      {items.length === 0 ? <Empty title="No students match your filters" /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((s) => (
            <Link key={s.id} href={`/dashboard/talent/${s.id}`} className="card space-y-3 transition hover:border-brand">
              <div className="flex items-center gap-3">
                <Avatar text={initials(s.name)} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{anon ? maskName(s.name) : s.name}</p>
                  <p className="truncate text-xs text-muted">{s.university}</p>
                </div>
              </div>
              <p className="text-sm">{s.major}{s.graduationYear ? ` · Class of ${s.graduationYear}` : ""}</p>
              <div className="flex items-center justify-between">
                <Rating value={s.rating} />
                {!anon && s.gpa != null && <span className="badge">GPA {s.gpa.toFixed(2)}</span>}
              </div>
              {!anon && <div className="flex flex-wrap gap-1.5">{s.skills.slice(0, 4).map((k) => <span key={k} className="badge-brand">{k}</span>)}</div>}
            </Link>
          ))}
        </div>
      )}

      {pages > 1 && (
        <nav className="flex items-center justify-center gap-3 text-sm" aria-label="Pagination">
          {f.page > 1 && <Link className="btn-ghost" href={qs(f.page - 1)}>Previous</Link>}
          <span className="text-muted">Page {f.page} of {pages}</span>
          {f.page < pages && <Link className="btn-ghost" href={qs(f.page + 1)}>Next</Link>}
        </nav>
      )}
    </div>
  );
}
