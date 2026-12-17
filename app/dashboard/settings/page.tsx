import { requireAccount } from "@/lib/auth";
import { ActionForm } from "@/components/form";
import { requestCompanyEmailVerification, submitVerification, updateProfile } from "@/app/actions";
import { CountrySelect } from "@/components/country-select";

export const metadata = { title: "Company profile" };

export default async function Settings() {
  const c = await requireAccount();
  return (
    <div className="max-w-2xl space-y-6">
      <div><h1 className="h1">Company profile</h1><p className="text-sm text-muted">Shown to students alongside your opportunities.</p></div>
      <div className="card space-y-3">
        <h2 className="font-semibold">Work email verification</h2>
        {c.emailVerifiedAt ? <p className="text-sm text-muted">Verified on {c.emailVerifiedAt.toISOString().slice(0, 10)}. Student information and publishing stay locked until company registration is approved.</p> : <>
          <p className="text-sm text-muted">Verify that you control this work email before accessing student information or publishing opportunities.</p>
          <ActionForm action={requestCompanyEmailVerification} submit="Send verification email">{null}</ActionForm>
        </>}
      </div>
      <div className="card space-y-4">
        <h2 className="font-semibold">Government registration verification</h2>
        <p className="text-sm text-muted">Status: {c.verificationStatus.replace("_", " ")}. An administrator must check the official registry before you can access student information or publish opportunities.</p>
        {!c.authorityVerified && <p className="text-sm text-muted">An administrator must also independently confirm the registrant&apos;s authority to represent this company.</p>}
        {c.verificationStatus !== "approved" && <ActionForm action={submitVerification} submit="Submit for review" className="grid gap-4 sm:grid-cols-2 [&>p]:sm:col-span-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="tpin">TPIN (Taxpayer Identification Number)</label><input id="tpin" name="tpin" required inputMode="numeric" pattern="[0-9\s\-]{10,14}" maxLength={14} defaultValue={c.tpin} placeholder="10 digits" className="input" /></div>
        </ActionForm>}
      </div>
      <div className="card">
        <ActionForm action={updateProfile} submit="Save profile" className="grid gap-4 sm:grid-cols-2 [&>p]:sm:col-span-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="name">Company name</label><input id="name" name="name" required defaultValue={c.name} className="input" /></div>
          <div><label className="label" htmlFor="industry">Industry</label><input id="industry" name="industry" required defaultValue={c.industry} className="input" /></div>
          <div><label className="label" htmlFor="size">Size</label><input id="size" name="size" defaultValue={c.size ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="country">Country of registration</label><CountrySelect id="country" name="country" defaultValue={c.country ?? "Zambia"} /></div>
          <div><label className="label" htmlFor="website">Website</label><input id="website" name="website" defaultValue={c.website ?? ""} className="input" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="description">About</label><textarea id="description" name="description" rows={4} defaultValue={c.description ?? ""} className="input" /></div>
        </ActionForm>
      </div>
    </div>
  );
}
