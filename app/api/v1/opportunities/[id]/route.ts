import { authorized, fail, json, unauthorized } from "@/lib/api";
import { getPublic, toPublic } from "@/lib/opportunities";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!authorized(req)) return unauthorized();
  const o = await getPublic(Number((await params).id));
  if (!o) return fail("Opportunity not found", 404);
  return json({ data: toPublic(o) });
}
