import { connectDB } from "@/lib/db";
import { readiness } from "@/lib/readiness.mjs";
import { connection } from "next/server";

export async function GET() {
  await connection();
  const result = await readiness(async () => {
    const connection = await connectDB();
    const database = connection.connection.db;
    if (!database) throw new Error("MongoDB connection unavailable");
    await database.command({ ping: 1 });
  });
  if (result.error) console.error("Campus API readiness check failed:", result.error);
  return Response.json(result.body, {
    status: result.status,
    headers: { "Cache-Control": "no-store" },
  });
}
