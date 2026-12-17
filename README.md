# InternBridge

## Local development

Install dependencies with `npm install`, copy `.env.example` to `.env.local`,
set a long random `CAMPUS_API_KEY`, and configure `MONGODB_URI` and
`MONGODB_DB`. The database must be a MongoDB replica set or Atlas cluster:
transactions are used for registration, applications and plan limits.
The database user needs permission to read and write data and create indexes.
Run `npm run dev` and open http://localhost:4000.

The app uses Mongoose and shares a connection pool within each server instance.
Indexes are created on first connection. Database failures are surfaced rather
than falling back to local storage. New databases are empty; no demo students
are inserted automatically. Sessions and login attempt limits are stored in
MongoDB. `CAMPUS_ORIGIN` is the allowed campus application origin. API routes
require the campus API key except for health checks and CORS preflight requests.
The proxy performs an initial route check; routes and actions also authorize
requests themselves.

MongoDB SRV and TXT lookups use `1.1.1.1` and `8.8.8.8` by default. Override
them with the comma-separated `MONGODB_DNS_SERVERS` environment variable, or
set it to an empty string to use the system DNS servers (for example, for
private DNS). This changes Node's `dns.resolve` servers for the entire app or
migration process, not Windows settings; `dns.lookup` still uses system DNS.
Public resolvers receive the queried hostnames and may be blocked by the
network or unable to resolve private hosts.
The development and production start scripts preload this configuration in
Next.js worker processes. Use those scripts instead of invoking `next` directly
when custom MongoDB DNS resolvers are needed.

The separate Admin Central portal can suspend company accounts. Suspended
companies cannot sign in or access their dashboard, and their opportunities
are not public. Suspension revokes existing sessions and moves open
opportunities to draft; restoring access does not republish them. Deploy the
portal and this version of InternBridge together to enforce these rules.

Company registration requires a country (chosen from a flag dropdown; Zambia is
the default) and a 10-digit TPIN. Admin Central must independently check the
TPIN against official records and record review notes before approving the company. These
details are claims, not automatic proof or verification of the account holder's
authority. No documents are uploaded. New and existing companies without
approval may sign in and update their profile and registration details, but
cannot access student data, publish opportunities or use billing. Existing
open opportunities are hidden until approval. Rejection or revocation moves
open opportunities to draft; reapproval does not republish those drafts.
Deploy the corresponding Admin Central changes together with this app.

## InternAlumni / campus API reliability

Use the existing server-side campus API key and a stable student `externalId`
(called `studentId` on application routes). Successful responses wrap their
payload in `data`.

- `POST /api/v1/applications` accepts `{ opportunityId, studentId, student,
  coverNote }`. The `student` profile (with at least `name`) is required only if
  the student has not been synced. The first submission returns `201` with
  `{ id, opportunityId, status, createdAt, updatedAt }`. Retry with the same
  student/opportunity pair after a timeout: `200` returns the existing ID and
  current status, even if the listing is now closed. A retry does not edit the
  application or profile. A new application never changes an existing profile.
- `GET /api/v1/applications?studentId=...` and
  `GET /api/v1/applications/{id}?studentId=...` return current status, `createdAt`,
  and `updatedAt` (the last status change, falling back to `createdAt` for older
  records). There is no inferred history for older records. Withdrawal or
  deletion of the listing can remove the application.
- `PUT /api/v1/students/{externalId}` syncs a full profile. Omitted `consent`
  preserves existing consent; for backward compatibility, a first sync or
  application without a consent field is treated as shared. Only send legacy
  writes if sharing was authorized upstream. To withdraw, send `DELETE` to
  the same URL or `PUT` with `{ "consent": false }` (no profile required).
  To order consent events and safely retry them, include the original
  non-future UTC ISO timestamp `consentUpdatedAt` (query parameter on `DELETE`,
  body field on `PUT`). Omit it only for a withdrawal taking effect now.
  Stale consent events return `409`; withdrawal wins on equal timestamps.
- Withdrawal deletes the shared profile fields, application/cover notes,
  performance records, shortlist entries and profile-view records in one
  transaction. It retains a minimal internal/external ID and consent timestamp
  tombstone even if the profile was never synced, to block late writes.
  Withdrawn students are hidden from recruiters; application and performance
  writes cannot re-enable sharing. Clear outstanding student writes in the
  originating app on withdrawal. To re-enable, sync a full profile with
  `consent: true` and a `consentUpdatedAt` strictly newer than the withdrawal.
- Opportunity list/detail responses include `stipend`, `lastActivityAt` (listing
  creation/edit or recruiter status change), and `lastResponseAt` (latest
  recruiter transition to a non-`applied` status; `null` if unknown). Student submissions do not reset
  these signals. `POST /api/v1/opportunities/{id}/reports` records a public
  listing concern with a random UUID v4 `reportId` and a `reason` of
  `misleading`, `scam`, `inappropriate`, `outdated`, or `other`. Do not send
  student IDs or notes. Retry with the same UUID and reason for `200` instead
  of a duplicate `201`; changing the reason for the same UUID returns `409`.
  Operators can review these records in the `opportunity_reports` collection.
- Employers can optionally specify compensation (`paid` or `unpaid`) and
  experience (`student`, `entry`, `mid`, or `senior`). Existing listings
  remain unspecified until edited; the app does not infer a category from
  free-text stipends. The list API accepts `location`, `compensation`, and
  `experience` filters and returns `meta.filterVersion: 1`. Location is a
  case-insensitive substring. Unspecified categories do not match a category
  filter. Deploy this API before the corresponding InternAlumni filter UI.
- The list API supports `before=<id>` with `page=1` for descending-ID
  pagination and advertises `meta.cursorVersion: 1`. It returns only IDs
  strictly smaller than the cursor, allowing the alumni app to scan for job
  alerts without sending members' private career topics. Newer listings added
  during a scan are considered in the following scan.

## Migrate existing SQLite data

Back up `.data/app.db` and its WAL files first, stop all app instances and
writers, and use an **empty, dedicated** MongoDB database as the destination.
Set the connection variables above. On a Node.js version with `node:sqlite`,
run `npm run migrate:sqlite` to validate the source and preview row counts, then
`npm run migrate:sqlite -- --apply` to import. Set `SQLITE_PATH` to use a
different source file. IDs, relationships, sessions, password hashes, and
existing records are preserved; timestamps and skill arrays are converted for
MongoDB. The script refuses duplicate performance records with the same
student, kind and title: resolve those duplicates in a backup before importing.

The import is offline and is not resumable. If it fails after writing begins,
the app refuses to use that incomplete destination. Investigate the error and
restart with a **new empty database**; do not start the app during the import.
Verify the imported data before switching traffic, and retain the SQLite backup
until the migration has been confirmed.

## Deployment limitations

Billing is a sandbox that does not charge a card. Use a real payment provider
before charging customers or relying on subscriptions. Configure the MongoDB
URI, database name, campus origin and API key as Vercel environment variables;
never expose credentials to the browser. Restrict database network access and
use TLS, backups and appropriate monitoring. Login throttling uses the
forwarded IP address supplied by the deployment platform; configure trusted
ingress so clients cannot spoof it. Verify the migration and all application
flows against your MongoDB deployment before serving production traffic.

Production launch also requires verified work-email ownership, a process to
confirm that the registrant is authorized to represent the registered company,
reviewer training and registry access, an appropriate privacy and retention
policy, and a protected admin portal with MFA. Registry details and manual
approval alone do not establish these controls.

Run `npm run lint`, `npm run build`, and `node --test` to validate changes.
Set `TEST_MONGODB_URI` to a test replica set for the campus API integration
tests; they create and remove a uniquely named test database.

Homepage photography: [Ninthgrid on Pexels — office meeting](https://www.pexels.com/photo/casual-office-meeting-in-lagos-nigeria-30688593/)
and [team collaboration](https://www.pexels.com/photo/team-collaboration-in-modern-office-setting-30688909/).
