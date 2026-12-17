import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Campus app API" };

const endpoints = [
  ["GET", "/api/v1/opportunities", "List open opportunities. Query: q, type, workMode, location, compensation (paid or unpaid), experience (student, entry, mid, senior), page, limit. Unspecified fields do not match a filter."],
  ["GET", "/api/v1/opportunities/{id}", "Includes stipend, lastActivityAt and lastResponseAt (null if no recruiter response is recorded)."],
  ["POST", "/api/v1/opportunities/{id}/reports", "Report a public listing with { reportId, reason }. Reuse the same random UUID v4 when retrying."],
  ["PUT", "/api/v1/students/{externalId}", "Sync a profile. Omitted consent preserves existing sharing state. Use { consent: false } to withdraw, or a full profile with consent: true and a newer consentUpdatedAt to resume."],
  ["GET", "/api/v1/students/{externalId}", "Read a shared student's consent and rating summary."],
  ["DELETE", "/api/v1/students/{externalId}", "Withdraw sharing and remove the profile and related student data. Optionally supply consentUpdatedAt as a query parameter."],
  ["POST", "/api/v1/students/{externalId}/performance", "Report performance: { kind, title, score 0-100, note } or { records: [...] }. Ratings update automatically."],
  ["POST", "/api/v1/applications", "Apply with { opportunityId, studentId, student, coverNote }. First submission returns 201; a retry returns 200 with the same receipt ID and current status."],
  ["GET", "/api/v1/applications?studentId=", "Application statuses and update timestamps for a student."],
  ["GET", "/api/v1/applications/{id}?studentId=", "Look up a receipt and its latest status for the supplied student."],
];

export default function Docs() {
  return (
    <div className="mx-auto w-full max-w-4xl space-y-8 px-6 py-8">
      <div className="flex items-center justify-between"><Logo /><Link href="/login" className="btn-ghost">Sign in</Link></div>
      <div>
        <h1 className="h1">Campus app API</h1>
        <p className="mt-2 text-muted">Partner apps (e.g. unzanav) authenticate server-side with <code className="bg-soft px-1.5 py-0.5">Authorization: Bearer &lt;CAMPUS_API_KEY&gt;</code>. Never expose the key in browser code.</p>
      </div>
      <div className="card divide-y divide-line p-0">
        {endpoints.map(([m, p, d]) => (
          <div key={m + p} className="p-4">
            <p className="break-all font-mono text-sm"><span className="mr-2 badge-brand">{m}</span>{p}</p>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </div>
      <pre className="overflow-x-auto bg-[#282f27] p-5 text-sm text-[#e9ece0]">{`curl http://localhost:4000/api/v1/opportunities \\
  -H "Authorization: Bearer $CAMPUS_API_KEY"`}</pre>
    </div>
  );
}
