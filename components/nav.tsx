"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function NavLink({ href, children, exact = false }: { href: string; children: React.ReactNode; exact?: boolean }) {
  const path = usePathname();
  const active = exact ? path === href : path.startsWith(href);
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`whitespace-nowrap border-l-2 px-3.5 py-2.5 text-[13px] font-semibold transition-colors ${active ? "border-brand bg-white/5 text-white" : "border-transparent text-[#c9cfc0] hover:text-brand"}`}
    >
      {children}
    </Link>
  );
}
