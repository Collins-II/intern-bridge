import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Campus app API" };

const endpoints = [
  ["GET", "/api/v1/opportunities", "List open opportunities. Query: q, type, workMode, page, limit."],
  ["GET", "/api/v1/opportunities/{id}", "Opportunity detail."],
  ["PUT", "/api/v1/students/{externalId}", "Create/update a student profile (name, email, university, major, gpa 0-4, graduationYear, level, skills[], bio)."],
  ["POST", "/api/v1/students/{externalId}/performance", "Report performance: { kind, title, score 0-100, note } or { records: [...] }. Ratings update automatically."],
  ["POST", "/api/v1/applications", "Apply: { opportunityId, studentId, student: {...}, coverNote }."],
  ["GET", "/api/v1/applications?studentId=", "Application statuses for a student."],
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
