import { authorized, json, unauthorized } from "@/lib/api";
import { listPublic, toPublic } from "@/lib/opportunities";

export async function GET(req: Request) {
  if (!authorized(req)) return unauthorized();
  const p = new URL(req.url).searchParams;
  const page = Math.max(1, Number(p.get("page")) || 1);
  const limit = Math.min(50, Math.max(1, Number(p.get("limit")) || 20));
  const { items, total } = await listPublic({
    q: p.get("q")?.slice(0, 100) || undefined, type: p.get("type") || undefined, mode: p.get("workMode") || undefined, page, limit,
  });
  return json({
    data: items.map(toPublic),
    meta: { page, limit, total },
  });
}
