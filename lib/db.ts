import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS companies (
  id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL, industry TEXT NOT NULL, website TEXT, size TEXT, country TEXT, description TEXT,
  plan TEXT NOT NULL DEFAULT 'none', plan_renews_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  plan TEXT NOT NULL, amount INTEGER NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY, external_id TEXT NOT NULL UNIQUE, name TEXT NOT NULL, email TEXT,
  university TEXT, major TEXT, gpa REAL, graduation_year INTEGER, level TEXT,
  skills TEXT NOT NULL DEFAULT '[]', bio TEXT, updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS performance (
  id INTEGER PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  kind TEXT NOT NULL, title TEXT NOT NULL, score REAL NOT NULL, note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS opportunities (
  id INTEGER PRIMARY KEY, company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL, description TEXT NOT NULL, location TEXT, work_mode TEXT NOT NULL DEFAULT 'onsite',
  type TEXT NOT NULL DEFAULT 'internship', stipend TEXT, skills TEXT NOT NULL DEFAULT '[]',
  deadline TEXT, status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS applications (
  id INTEGER PRIMARY KEY, opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  cover_note TEXT, status TEXT NOT NULL DEFAULT 'applied',
  created_at TEXT NOT NULL DEFAULT (datetime('now')), UNIQUE (opportunity_id, student_id)
);
CREATE TABLE IF NOT EXISTS shortlist (
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')), PRIMARY KEY (company_id, student_id)
);
CREATE TABLE IF NOT EXISTS profile_views (
  company_id INTEGER NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  month TEXT NOT NULL, PRIMARY KEY (company_id, student_id, month)
);
CREATE INDEX IF NOT EXISTS idx_perf_student ON performance(student_id);
CREATE INDEX IF NOT EXISTS idx_opp_company ON opportunities(company_id);
CREATE INDEX IF NOT EXISTS idx_app_opp ON applications(opportunity_id);
`;

const g = globalThis as unknown as { __db?: DatabaseSync };

function open(): DatabaseSync {
  mkdirSync(".data", { recursive: true });
  const d = new DatabaseSync(".data/app.db");
  d.exec(SCHEMA);
  if (process.env.NODE_ENV !== "production") seed(d);
  return d;
}

export function db(): DatabaseSync {
  return (g.__db ??= open());
}

const STUDENTS = [
  ["Amara Okafor", "Computer Science", "University of Nairobi", 3.9, 2026, ["TypeScript", "React", "Node.js", "SQL"]],
  ["Liam Chen", "Software Engineering", "Strathmore University", 3.6, 2026, ["Python", "Django", "Docker"]],
  ["Zanele Dlamini", "Data Science", "University of Cape Town", 3.8, 2027, ["Python", "Pandas", "Machine Learning", "SQL"]],
  ["Kwame Mensah", "Electrical Engineering", "KNUST", 3.4, 2026, ["Embedded C", "MATLAB", "IoT"]],
  ["Fatima Bello", "Business Administration", "University of Lagos", 3.7, 2026, ["Excel", "Marketing", "Analytics"]],
  ["Noah Kimani", "Computer Science", "Kenyatta University", 3.2, 2027, ["Java", "Spring", "Kotlin"]],
  ["Aisha Hassan", "Information Systems", "Makerere University", 3.5, 2026, ["Power BI", "SQL", "Figma"]],
  ["Tendai Moyo", "Finance", "University of Zimbabwe", 3.85, 2026, ["Financial Modeling", "Excel", "Bloomberg"]],
  ["Sofia Rossi", "Graphic Design", "Strathmore University", 3.3, 2027, ["Figma", "Illustrator", "Branding"]],
  ["Daniel Osei", "Mechanical Engineering", "KNUST", 3.1, 2026, ["CAD", "SolidWorks", "Lean"]],
  ["Grace Wanjiru", "Computer Science", "University of Nairobi", 3.95, 2026, ["Go", "Kubernetes", "Cloud", "React"]],
  ["Yusuf Abdi", "Cybersecurity", "Kenyatta University", 3.55, 2027, ["Networking", "Pen Testing", "Linux"]],
] as const;

function seed(d: DatabaseSync) {
  const n = d.prepare("SELECT COUNT(*) c FROM students").get() as { c: number };
  if (n.c > 0) return;
  const ins = d.prepare(
    "INSERT INTO students (external_id,name,email,university,major,gpa,graduation_year,level,skills,bio) VALUES (?,?,?,?,?,?,?,?,?,?)",
  );
  const perf = d.prepare("INSERT INTO performance (student_id,kind,title,score,note) VALUES (?,?,?,?,?)");
  const kinds = ["course", "assessment", "project", "peer"];
  STUDENTS.forEach((s, i) => {
    const email = `${s[0].toLowerCase().replace(/\s+/g, ".")}@student.example.edu`;
    const r = ins.run(`demo-${i + 1}`, s[0], email, s[2], s[1], s[3], s[4], "undergraduate",
      JSON.stringify(s[5]), `${s[1]} student passionate about building real-world experience.`);
    const base = Math.round((s[3] / 4) * 100);
    kinds.forEach((k, j) =>
      perf.run(Number(r.lastInsertRowid), k, `${k[0].toUpperCase()}${k.slice(1)} ${j + 1}`,
        Math.min(100, Math.max(40, base + ((i * 7 + j * 5) % 11) - 5)), null),
    );
  });
}
