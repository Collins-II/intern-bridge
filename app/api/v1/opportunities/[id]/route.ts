import { authorized, fail, json, positiveId, unauthorized } from "@/lib/api";
import { getPublic, toPublic } from "@/lib/opportunities";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!authorized(req)) return unauthorized();
  const id = positiveId((await params).id);
  if (!id) return fail("Opportunity not found", 404);
  const o = await getPublic(id);
  if (!o) return fail("Opportunity not found", 404);
  return json({ data: toPublic(o) });
}
