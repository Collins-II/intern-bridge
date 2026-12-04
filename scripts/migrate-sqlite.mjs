import { DatabaseSync } from "node:sqlite";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import mongoose from "mongoose";
import { configureDns } from "../lib/dns.mjs";

const require = createRequire(import.meta.url);
require("@next/env").loadEnvConfig(process.cwd());
const sourcePath = process.env.SQLITE_PATH || ".data/app.db";
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("MONGODB_URI is required");
if (!existsSync(sourcePath)) throw new Error("SQLite source does not exist");

const tables = ["users", "sessions", "companies", "payments", "students", "performance", "opportunities", "applications", "shortlist", "profile_views"];
const numbered = ["users", "companies", "payments", "students", "performance", "opportunities", "applications"];
const source = new DatabaseSync(sourcePath, { readOnly: true });
let connected = false;
try {
  source.exec("BEGIN");
  if (source.prepare("PRAGMA quick_check").get().quick_check !== "ok") throw new Error("SQLite integrity check failed");
  if (source.prepare("PRAGMA foreign_key_check").all().length) throw new Error("SQLite foreign key check failed");
  const rows = Object.fromEntries(tables.map((table) => [table, source.prepare(`SELECT * FROM ${table}`).all().map((row) => ({ ...row }))]));
  for (const table of tables) {
    for (const row of rows[table]) {
      for (const key of ["created_at", "updated_at"]) {
        if (typeof row[key] === "string" && /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(row[key])) {
          row[key] = `${row[key].replace(" ", "T")}.000Z`;
        }
      }
    }
  }
  for (const table of ["students", "opportunities"]) {
    for (const row of rows[table]) {
      row.skills = JSON.parse(row.skills);
      if (!Array.isArray(row.skills) || row.skills.some((value) => typeof value !== "string")) {
        throw new Error(`Invalid skills in ${table} record ${row.id}`);
      }
    }
  }
  for (const row of rows.sessions) {
    row.expires_at = new Date(row.expires_at);
    if (Number.isNaN(row.expires_at.valueOf())) throw new Error("Invalid session expiration");
  }
  const seen = new Set();
  for (const row of rows.performance) {
    const key = JSON.stringify([row.student_id, row.kind, row.title]);
    if (seen.has(key)) throw new Error("Duplicate performance kind/title records exist; resolve them before migration");
    seen.add(key);
  }
  console.log("SQLite rows:", Object.fromEntries(tables.map((name) => [name, rows[name].length])));
  if (!process.argv.includes("--apply")) {
    console.log("Dry run complete. Add --apply to import into an empty MongoDB database.");
  } else {
    configureDns();
    await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || undefined, serverSelectionTimeoutMS: 10000 });
    connected = true;
    const db = mongoose.connection.db;
    if (!db) throw new Error("MongoDB connection unavailable");
    const existing = await db.listCollections({}, { nameOnly: true }).toArray();
    if (existing.some((collection) => !collection.name.startsWith("system."))) {
      throw new Error("Destination must be an empty database; no data was imported");
    }
    await db.collection("_migration").insertOne({ _id: "sqlite-import", status: "in_progress", started_at: new Date() });
    for (const table of tables) {
      if (rows[table].length) await db.collection(table).insertMany(rows[table], { ordered: true });
    }
    for (const table of numbered) {
      const max = rows[table].reduce((value, row) => Math.max(value, row.id), 0);
      await db.collection("counters").insertOne({ _id: table, value: max });
    }
    await db.collection("_migration").updateOne({ _id: "sqlite-import" }, { $set: { status: "complete", completed_at: new Date() } });
    console.log("Import complete. Start the app only after validating the imported data.");
  }
} finally {
  source.exec("ROLLBACK");
  source.close();
  if (connected) await mongoose.disconnect();
}
