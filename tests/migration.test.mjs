import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync, rmSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

function fixture(duplicate = false) {
  const dir = mkdtempSync(join(tmpdir(), "internbridge-migration-"));
  const file = join(dir, "source.db");
  const db = new DatabaseSync(file);
  db.exec(`
    CREATE TABLE users (id INTEGER);
    CREATE TABLE sessions (expires_at TEXT);
    CREATE TABLE companies (id INTEGER);
    CREATE TABLE payments (id INTEGER);
    CREATE TABLE students (id INTEGER, skills TEXT);
    CREATE TABLE performance (id INTEGER, student_id INTEGER, kind TEXT, title TEXT);
    CREATE TABLE opportunities (id INTEGER, skills TEXT);
    CREATE TABLE applications (id INTEGER);
    CREATE TABLE shortlist (student_id INTEGER);
    CREATE TABLE profile_views (student_id INTEGER);
    INSERT INTO students VALUES (5, '["SQL"]');
    INSERT INTO performance VALUES (2, 5, 'course', 'Exam');
    INSERT INTO sessions VALUES ('2030-01-01T00:00:00.000Z');
  `);
  if (duplicate) db.exec("INSERT INTO performance VALUES (3, 5, 'course', 'Exam')");
  db.close();
  return { dir, file };
}
function run(file) {
  return spawnSync(process.execPath, ["scripts/migrate-sqlite.mjs"], {
    cwd: process.cwd(), encoding: "utf8",
    env: { ...process.env, SQLITE_PATH: file, MONGODB_URI: "mongodb://127.0.0.1:1/test" },
  });
}
function cleanup({ file, dir }) {
  rmSync(file);
  rmdirSync(dir);
}
test("dry run validates SQLite without connecting to MongoDB or modifying the source", () => {
  const f = fixture();
  try {
    const result = run(f.file);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Dry run complete/);
    const db = new DatabaseSync(f.file, { readOnly: true });
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM students").get().n, 1);
    db.close();
  } finally { cleanup(f); }
});
test("dry run refuses duplicate performance records rather than dropping data", () => {
  const f = fixture(true);
  try {
    const result = run(f.file);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Duplicate performance/);
  } finally { cleanup(f); }
});
