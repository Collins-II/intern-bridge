import { ActionForm } from "@/components/form";
import { saveOpportunity } from "@/app/actions";
import { MODES, TYPES, type Opportunity } from "@/lib/opportunities";
import { COMPENSATION, EXPERIENCE } from "@/lib/opportunity-filters";

export function OpportunityForm({ o }: { o?: Opportunity }) {
  return (
    <ActionForm action={saveOpportunity} submit={o ? "Save changes" : "Create opportunity"} className="card grid gap-4 sm:grid-cols-2 [&>p]:sm:col-span-2 [&>button]:sm:col-span-2 [&>button]:sm:w-fit">
      {o && <input type="hidden" name="id" value={o.id} />}
      <div className="sm:col-span-2"><label className="label" htmlFor="title">Title</label>
        <input id="title" name="title" required maxLength={140} defaultValue={o?.title} className="input" placeholder="Software Engineering Intern" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="description">Description</label>
        <textarea id="description" name="description" required rows={6} maxLength={5000} defaultValue={o?.description} className="input" /></div>
      <div><label className="label" htmlFor="type">Type</label>
        <select id="type" name="type" className="input" defaultValue={o?.type ?? "internship"}>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
      <div><label className="label" htmlFor="workMode">Work mode</label>
        <select id="workMode" name="workMode" className="input" defaultValue={o?.workMode ?? "onsite"}>{MODES.map((t) => <option key={t}>{t}</option>)}</select></div>
      <div><label className="label" htmlFor="location">Location</label>
        <input id="location" name="location" maxLength={120} defaultValue={o?.location ?? ""} className="input" /></div>
      <div><label className="label" htmlFor="stipend">Stipend</label>
        <input id="stipend" name="stipend" maxLength={60} defaultValue={o?.stipend ?? ""} className="input" placeholder="e.g. $500 / month" /></div>
      <div><label className="label" htmlFor="compensation">Compensation category</label>
        <select id="compensation" name="compensation" className="input" defaultValue={o?.compensation ?? ""}><option value="">Not specified</option>{COMPENSATION.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
      <div><label className="label" htmlFor="experience">Experience level</label>
        <select id="experience" name="experience" className="input" defaultValue={o?.experience ?? ""}><option value="">Not specified</option>{EXPERIENCE.map((value) => <option key={value} value={value}>{value}</option>)}</select></div>
      <div><label className="label" htmlFor="skills">Skills (comma separated)</label>
        <input id="skills" name="skills" maxLength={400} defaultValue={o?.skills.join(", ")} className="input" /></div>
      <div><label className="label" htmlFor="deadline">Application deadline</label>
        <input id="deadline" name="deadline" type="date" defaultValue={o?.deadline ?? ""} className="input" /></div>
      <div className="sm:col-span-2"><label className="label" htmlFor="status">Status</label>
        <select id="status" name="status" className="input sm:max-w-xs" defaultValue={o?.status ?? "open"}>
          <option value="open">Open (visible in campus apps)</option><option value="draft">Draft</option><option value="closed">Closed</option>
        </select></div>
    </ActionForm>
  );
}
