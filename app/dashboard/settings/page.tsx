import { requireCompany } from "@/lib/auth";
import { ActionForm } from "@/components/form";
import { updateProfile } from "@/app/actions";

export const metadata = { title: "Company profile" };

export default async function Settings() {
  const c = await requireCompany();
  return (
    <div className="max-w-2xl space-y-6">
      <div><h1 className="h1">Company profile</h1><p className="text-sm text-muted">Shown to students alongside your opportunities.</p></div>
      <div className="card">
        <ActionForm action={updateProfile} submit="Save profile" className="grid gap-4 sm:grid-cols-2 [&>p]:sm:col-span-2">
          <div className="sm:col-span-2"><label className="label" htmlFor="name">Company name</label><input id="name" name="name" required defaultValue={c.name} className="input" /></div>
          <div><label className="label" htmlFor="industry">Industry</label><input id="industry" name="industry" required defaultValue={c.industry} className="input" /></div>
          <div><label className="label" htmlFor="size">Size</label><input id="size" name="size" defaultValue={c.size ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="country">Country</label><input id="country" name="country" defaultValue={c.country ?? ""} className="input" /></div>
          <div><label className="label" htmlFor="website">Website</label><input id="website" name="website" defaultValue={c.website ?? ""} className="input" /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="description">About</label><textarea id="description" name="description" rows={4} defaultValue={c.description ?? ""} className="input" /></div>
        </ActionForm>
      </div>
    </div>
  );
}
