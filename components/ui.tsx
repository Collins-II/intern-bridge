import Link from "next/link";

export const IMG = {
  hero: "https://images.pexels.com/photos/30688593/pexels-photo-30688593.jpeg?auto=compress&cs=tinysrgb&w=2000",
  team: "https://images.pexels.com/photos/30688909/pexels-photo-30688909.jpeg?auto=compress&cs=tinysrgb&w=1600",
  campus: "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1600&q=85",
};

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="InternBridge home">
      <span className="font-serif text-[44px] font-bold leading-[0.7] tracking-[-0.13em]">
        i<span className="text-brand">.</span>
      </span>
      <span className={`text-xl font-extrabold leading-none tracking-[-0.06em] ${light ? "text-white" : ""}`}>
        internbridge<sup className="ml-0.5 align-top text-[8px] tracking-normal">®</sup>
        <small className="mt-1.5 block text-[7px] font-bold tracking-[0.18em]">CAMPUS TO CAREER</small>
      </span>
    </Link>
  );
}

export function Arrow({ className = "size-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 12h16" /><path d="m14 6 6 6-6 6" />
    </svg>
  );
}

export function Rating({ value }: { value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`${value.toFixed(1)} / 5`}>
      <span className="flex gap-px" aria-hidden>
        {[1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`h-1.5 w-4 ${value >= i - 0.5 ? "bg-brand" : "bg-line"}`} />
        ))}
      </span>
      <span className="text-sm font-bold">{value.toFixed(1)}</span>
    </span>
  );
}

export function Avatar({ text }: { text: string }) {
  return (
    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[#e9d8c9] text-sm font-bold text-[#b55838]">
      {text}
    </span>
  );
}

export function Alert({ kind = "error", children }: { kind?: "error" | "ok"; children: React.ReactNode }) {
  return (
    <p role={kind === "error" ? "alert" : "status"}
      className={`border-l-2 px-4 py-3 text-sm ${kind === "error" ? "border-brand bg-[#fbf1e9] text-[#8a3320]" : "border-accent bg-[#eef2e8] text-[#3d5535]"}`}>
      {children}
    </p>
  );
}

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-2 py-16 text-center">
      <p className="font-serif text-2xl tracking-tight">{title}</p>
      <div className="text-sm text-muted">{children}</div>
    </div>
  );
}

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
      <div>
        <p className="eyebrow"><span className="dot" />{eyebrow}</p>
        <h1 className="h1 mt-3">{title}</h1>
      </div>
      {children}
    </div>
  );
}
