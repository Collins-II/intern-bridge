import { createHash, timingSafeEqual } from "node:crypto";

const digest = (value: string) => createHash("sha256").update(value).digest();

export function authorized(req: Request): boolean {
  const key = process.env.CAMPUS_API_KEY;
  if (!key) return false;
  const header = req.headers.get("authorization");
  const given = header?.startsWith("Bearer ") ? header.slice(7) : req.headers.get("x-api-key");
  return !!given && timingSafeEqual(digest(given), digest(key));
}
