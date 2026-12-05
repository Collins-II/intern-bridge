import Link from "next/link";
import { Arrow, IMG, Logo } from "@/components/ui";
import { PAID_PLANS } from "@/lib/plans";

const audiences = [
  ["01", "Campus apps", "Sync students and their academic performance through one secure API."],
  ["02", "Companies", "Self-register, subscribe and publish internships to every connected app."],
  ["03", "Recruiters", "Search rated candidates, shortlist and manage applications."],
  ["04", "Students", "Discover verified opportunities inside the app they already use."],
];

const promises = [
  ["Verified, not claimed.", "Grades and assessments come straight from campus apps"],
  ["Ratings that move.", "Performance updates the moment a student does well"],
  ["Private by design.", "Student data is shared only per subscription plan"],
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex h-8 items-center justify-between bg-[#282f27] px-5 text-[9px] font-bold tracking-[0.1em] text-[#e9ece0] lg:px-[52px]">
        <span>CAMPUS TO CAREER.</span>
        <span className="hidden font-normal tracking-[0.025em] sm:block text-[10px]">Companies hiring now <span className="mx-2 text-[#d39c71]">✳</span> Internships, attachments &amp; graduate programs</span>
        <Link href="/docs">API for campus apps ↗</Link>
      </div>

      <header className="shell flex min-h-[87px] flex-wrap items-center justify-between gap-x-3 gap-y-4 py-4">
        <div className="flex items-center gap-10">
          <Logo />
          <nav className="hidden gap-10 text-[13px] font-semibold md:flex" aria-label="Main">
            <a href="#plans" className="transition-colors hover:text-brand">Plans</a>
            <a href="#how" className="transition-colors hover:text-brand">How it works</a>
            <Link href="/docs" className="transition-colors hover:text-brand">API</Link>
          </nav>
        </div>
        <div className="flex items-center gap-3 text-[13px] font-semibold sm:gap-5">
          <Link href="/login" className="transition-colors hover:text-brand">Sign in</Link>
          <Link href="/register" className="btn gap-2 px-3 sm:gap-6 sm:px-5"><span className="sm:hidden">Register</span><span className="hidden sm:inline">Register company</span><Arrow /></Link>
        </div>
      </header>

      <section className="shell relative min-h-[560px] overflow-hidden bg-[#5e6855] text-white" aria-label="Introduction">
        <div className="hero-image absolute inset-0 bg-cover bg-[60%_center] sm:bg-center" style={{ backgroundImage: `url(${IMG.hero})` }} />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,#1a231be0_0%,#242b21b8_40%,#242b2114_85%),linear-gradient(#0000_70%,#14191440)]" />
        <div className="hero-content relative max-w-2xl px-5 pb-28 pt-16 sm:px-[7%] sm:pt-20">
          <p className="eyebrow text-[#e5e9db]"><span className="h-px w-6 bg-[#d6dfcc]" />The recruitment edit</p>
          <h1 className="mt-7 font-serif text-[clamp(38px,6vw,78px)] font-normal leading-[1.04] tracking-[-0.055em]">
            Hire interns who<br /><em className="text-peach">prove</em> their worth.
          </h1>
          <p className="mt-6 max-w-sm text-sm leading-[1.8] text-[#e1e4d9]">
            Verified academics and tracked performance ratings, from the campus apps students already use.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/register" className="btn-light">Register your company <Arrow /></Link>
            <Link href="/docs" className="btn-ghost border-white/50 text-white">Integrate a campus app</Link>
          </div>
        </div>
        <div className="absolute inset-x-5 bottom-6 flex flex-wrap justify-between gap-2 text-[8px] font-bold tracking-[0.14em] text-white/80">
          <span>BRIDGING CAMPUS &amp; CORPORATE</span><span>SCROLL TO EXPLORE ↓</span>
        </div>
      </section>

      <section className="shell flex flex-wrap items-end justify-between gap-6 pb-9 pt-14">
        <div>
          <p className="eyebrow"><span className="dot" />A different kind of recruiter</p>
          <h2 className="serif mt-4 text-[40px]">Good talent lives here<span className="text-brand">.</span></h2>
        </div>
        <p className="max-w-xs text-[13px] leading-[1.8] text-muted">One bridge, four audiences. No noise, no spreadsheets. Just evidence-based hiring.</p>
      </section>

      <section id="how" className="shell border-y border-line pb-6 pt-4">
        <div className="topline flex justify-between"><span>Who it is for</span><span>01 — The platform</span></div>
        <div className="mt-5 grid sm:grid-cols-2 lg:grid-cols-4">
          {audiences.map(([n, t, d]) => (
            <div key={t} className="border-line py-3 pr-6 lg:border-r lg:pl-5 lg:first:pl-0 lg:last:border-0">
              <div className="flex items-center justify-between"><p className="text-xs font-bold">{t}</p><small className="text-[8px] text-[#a6a99f]">{n}</small></div>
              <p className="mt-2 text-xs leading-relaxed text-muted">{d}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="plans" className="shell py-[72px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow"><span className="dot" />Subscriptions</p>
            <h2 className="serif mt-4 text-[43px]">Pick your plan.</h2>
            <p className="mt-2.5 text-[13px] text-[#82867b]">Cancel any time. Every plan includes applicant management.</p>
          </div>
          <Link href="/register" className="link-arrow">Get started <Arrow /></Link>
        </div>
        <div className="grid gap-[18px] md:grid-cols-3">
          {PAID_PLANS.map((p) => (
            <div key={p.id} className="group flex flex-col">
              <div className={`relative flex h-44 flex-col justify-between p-5 ${p.id === "growth" ? "bg-sage text-brand" : "bg-[#eeeee9]"}`}>
                <span className="w-fit bg-[#f9f9f4] px-2.5 py-1.5 text-[8px] font-extrabold tracking-[0.1em] text-ink">{p.id === "growth" ? "MOST POPULAR" : p.name.toUpperCase()}</span>
                <p className="font-serif text-5xl tracking-[-0.05em]">ZMW{p.price}<span className="font-sans text-xs tracking-normal opacity-70"> / month</span></p>
              </div>
              <div className="flex flex-1 flex-col border border-t-0 border-line p-5">
                <ul className="flex-1 space-y-2.5 text-[13px]">
                  {p.features.map((f) => <li key={f} className="flex gap-2.5"><span className="text-brand">✳</span>{f}</li>)}
                </ul>
                <Link href="/register" className={`${p.id === "growth" ? "btn" : "btn-ghost"} mt-6 justify-between`}>Choose {p.name} <Arrow /></Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="shell grid border-y border-line md:grid-cols-3">
        {promises.map(([t, d]) => (
          <div key={t} className="flex items-center gap-4 border-line py-7 md:border-r md:px-7 md:first:pl-0 md:last:border-0">
            <span className="text-2xl text-brand">✳</span>
            <span><strong className="block text-[13px]">{t}</strong><small className="text-xs text-muted">{d}</small></span>
          </div>
        ))}
      </section>

      <section className="shell grid gap-0 py-[72px] md:grid-cols-2">
        <div className="min-h-72 bg-[#eeeee9] bg-cover bg-center" style={{ backgroundImage: `url(${IMG.team})` }} role="img" aria-label="Colleagues collaborating around a laptop" />
        <div className="flex flex-col items-start justify-center bg-card p-8 sm:p-14">
          <p className="eyebrow"><span className="dot" />More than a job board</p>
          <h2 className="mt-5 font-serif text-[clamp(40px,4.4vw,60px)] leading-[1.04] tracking-[-0.055em]">Come on in.<br /><em className="text-brand">Meet your next hire.</em></h2>
          <p className="mt-5 max-w-md text-sm leading-[1.8] text-muted">Create a workspace in minutes, subscribe, and start publishing opportunities to campuses across the network.</p>
          <Link href="/register" className="btn mt-7">Register your company <Arrow /></Link>
        </div>
      </section>

      <footer className="mt-auto bg-[#282f27] text-[#e9ece0]">
        <div className="shell grid gap-10 py-14 md:grid-cols-4">
          <div><p className="text-2xl font-extrabold tracking-[-0.06em]">internbridge<sup className="text-[8px]">®</sup></p><p className="mt-3 text-sm text-[#a9b09f]">Evidence-based hiring from campus to career.</p></div>
          <div className="space-y-3 text-sm"><span className="topline block text-[#a9b09f]">Explore</span><a className="block hover:text-brand" href="#plans">Plans</a><Link className="block hover:text-brand" href="/register">Register</Link></div>
          <div className="space-y-3 text-sm"><span className="topline block text-[#a9b09f]">Build</span><Link className="block hover:text-brand" href="/docs">Campus app API</Link><Link className="block hover:text-brand" href="/login">Sign in</Link></div>
          <p className="font-serif text-3xl leading-tight tracking-[-0.05em]">Made for<br /><em className="text-peach">real hiring.</em></p>
        </div>
        <div className="shell flex justify-between border-t border-white/10 py-5 text-[9px] font-bold tracking-[0.1em] text-[#a9b09f]">
          <span>INTERNBRIDGE. ALL RIGHTS RESERVED.</span><span>CAMPUS TO CAREER ↗</span>
        </div>
      </footer>
    </div>
  );
}
