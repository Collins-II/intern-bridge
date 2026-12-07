"use client";

import { useEffect, useRef, useState } from "react";
import * as Flags from "country-flag-icons/react/3x2";
import { COUNTRIES } from "@/lib/countries";

const flags = Flags as unknown as Record<string, React.ComponentType<{ className?: string; title?: string }>>;

function Flag({ code }: { code: string }) {
  const Icon = flags[code];
  return Icon ? <Icon className="h-4 w-6 shrink-0 rounded-sm" /> : <span className="w-6" />;
}

export function CountrySelect({ id, name, defaultValue = "Zambia" }: { id: string; name: string; defaultValue?: string }) {
  const [value, setValue] = useState(COUNTRIES.some((c) => c.name === defaultValue) ? defaultValue : "Zambia");
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = COUNTRIES.find((c) => c.name === value);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  return (
    <div ref={root} className="relative" onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
      <input type="hidden" name={name} value={value} />
      <button type="button" id={id} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} className="input flex items-center gap-2 text-left">
        {current && <Flag code={current.code} />}
        <span className="flex-1 truncate">{value}</span>
        <span aria-hidden>▾</span>
      </button>
      {open && (
        <ul role="listbox" aria-labelledby={id} className="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-lg border border-black/10 bg-white py-1 shadow-lg">
          {COUNTRIES.map((c) => (
            <li key={c.code} role="option" aria-selected={c.name === value}
              ref={(el) => { if (el && c.name === value) el.scrollIntoView({ block: "nearest" }); }}
              onClick={() => { setValue(c.name); setOpen(false); }}
              className={`flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm hover:bg-black/5 ${c.name === value ? "font-bold" : ""}`}>
              <Flag code={c.code} />{c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
