import Link from "next/link";
import { logout } from "@/app/actions";
import { requireAccount } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { NavLink } from "@/components/nav";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const c = await requireAccount();
  return (
    <div className="flex flex-1 flex-col md:flex-row">
      <aside className="flex min-w-0 shrink-0 flex-col gap-6 bg-[#282f27] p-4 md:sticky md:top-0 md:h-screen md:w-64 md:p-6">
        <div className="flex items-center justify-between gap-3">
          <Logo light />
          <form action={logout} className="md:hidden"><button className="text-xs font-bold text-[#c9cfc0] hover:text-brand">Sign out</button></form>
        </div>
        <nav className="flex max-w-full gap-1 overflow-x-auto md:flex-col" aria-label="Main">
          <NavLink href="/dashboard" exact>Overview</NavLink>
          <NavLink href="/dashboard/talent">Talent search</NavLink>
          <NavLink href="/dashboard/shortlist">Shortlist</NavLink>
          <NavLink href="/dashboard/opportunities">Opportunities</NavLink>
          <NavLink href="/dashboard/applications">Applications</NavLink>
          <NavLink href="/dashboard/billing">Subscription</NavLink>
          <NavLink href="/dashboard/settings">Company profile</NavLink>
        </nav>
        <div className="mt-auto hidden space-y-3 border-t border-white/10 pt-5 md:block">
          <p className="truncate text-sm font-bold text-white">{c.name}</p>
          <p className="truncate text-xs text-[#a9b09f]">{c.email}</p>
          <Link href="/dashboard/billing" className={c.plan.id === "none" ? "badge-warn" : "badge-ok"}>
            {c.plan.id === "none" ? "No active plan" : `${c.plan.name} plan`}
          </Link>
          <form action={logout}><button className="block text-xs font-bold text-[#c9cfc0] transition-colors hover:text-brand cursor-pointer">Sign out ↗</button></form>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-5 md:p-12">{children}</main>
    </div>
  );
}
