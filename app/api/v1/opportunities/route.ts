import { authorized, fail, json, positiveId, unauthorized } from "@/lib/api";
import { listPublic, toPublic } from "@/lib/opportunities";
import { COMPENSATION, EXPERIENCE } from "@/lib/opportunity-filters";

export async function GET(req: Request) {
  if (!authorized(req)) return unauthorized();
  const p = new URL(req.url).searchParams;
  const page = Math.max(1, Number(p.get("page")) || 1);
  const limit = Math.min(50, Math.max(1, Number(p.get("limit")) || 20));
  const compensation = p.get("compensation") || "";
  const experience = p.get("experience") || "";
  const rawBefore = p.get("before");
  const before = rawBefore === null ? undefined : positiveId(rawBefore);
  if (rawBefore !== null && !before) return fail("Invalid opportunity cursor.", 400);
  if ((compensation && !COMPENSATION.some((value) => value === compensation)) || (experience && !EXPERIENCE.some((value) => value === experience))) {
    return fail("Invalid opportunity filters.", 400);
  }
  const { items, total } = await listPublic({
    q: p.get("q")?.slice(0, 100) || undefined, type: p.get("type") || undefined, mode: p.get("workMode") || undefined,
    location: p.get("location")?.slice(0, 100) || undefined, compensation: compensation || undefined, experience: experience || undefined, before: before || undefined, page, limit,
  });
  return json({
    data: items.map(toPublic),
    meta: { page, limit, total, filterVersion: 1, cursorVersion: 1 },
  });
}
