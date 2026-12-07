import Link from "next/link";
import { ActionForm } from "@/components/form";
import { AuthShell } from "@/components/auth-shell";
import { register } from "@/app/actions";
import { CountrySelect } from "@/components/country-select";

export const metadata = { title: "Register your company" };

export default function Register() {
  return (
    <AuthShell quote={<>Meet the talent <em className="text-peach">before everyone else.</em></>}>
      <p className="eyebrow"><span className="dot" />Step 1 — Your company</p>
      <h1 className="h1 mt-4">Register.</h1>
      <p className="mb-8 mt-2 text-sm text-muted">Create a workspace and submit government registration details for manual review before accessing student profiles or publishing opportunities.</p>
      <ActionForm action={register} submit="Create account →" className="grid gap-5 sm:grid-cols-2 [&>p]:sm:col-span-2 [&>button]:sm:col-span-2 [&>button]:sm:w-fit">
        <div className="sm:col-span-2"><label className="label" htmlFor="name">Company name</label>
          <input id="name" name="name" required maxLength={120} className="input" /></div>
        <div><label className="label" htmlFor="industry">Industry</label>
          <input id="industry" name="industry" required maxLength={80} placeholder="e.g. Fintech" className="input" /></div>
        <div><label className="label" htmlFor="size">Company size</label>
          <select id="size" name="size" className="input" defaultValue="11-50">
            {["1-10", "11-50", "51-200", "201-1000", "1000+"].map((s) => <option key={s}>{s}</option>)}
          </select></div>
        <div><label className="label" htmlFor="country">Country of registration</label>
          <CountrySelect id="country" name="country" /></div>
        <div><label className="label" htmlFor="website">Website</label>
          <input id="website" name="website" type="url" placeholder="https://" className="input" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="email">Work email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className="input" /></div>
        <div><label className="label" htmlFor="password">Password</label>
          <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" />
          <p className="mt-1 text-xs text-muted">At least 10 characters.</p></div>
        <div><label className="label" htmlFor="confirm">Confirm password</label>
          <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className="input" /></div>
        <div className="sm:col-span-2"><label className="label" htmlFor="tpin">TPIN (Taxpayer Identification Number)</label>
          <input id="tpin" name="tpin" required inputMode="numeric" pattern="[0-9\s\-]{10,14}" maxLength={14} placeholder="10 digits" className="input" />
          <p className="mt-1 text-xs text-muted">Issued by the tax authority. We verify it against official records before granting access.</p></div>
      </ActionForm>
      <p className="mt-8 text-sm text-muted">Already registered? <Link href="/login" className="font-bold text-ink underline decoration-brand underline-offset-4">Sign in</Link></p>
    </AuthShell>
  );
}
