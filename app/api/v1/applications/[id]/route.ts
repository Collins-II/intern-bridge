import { authorized, fail, json, positiveId, unauthorized, validExternalId } from "@/lib/api";
import { listApplications } from "@/lib/applications";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!authorized(req)) return unauthorized();
  const id = positiveId((await params).id);
  if (!id) return fail("Invalid application id", 422);
  const studentId = new URL(req.url).searchParams.get("studentId");
  if (!studentId || !validExternalId(studentId)) return fail("A valid studentId query parameter is required", 422);
  const [app] = await listApplications(studentId, id);
  return app ? json({ data: app }) : fail("Application not found", 404);
}
