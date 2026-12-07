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

Run `npm run lint` and `npm run build` to validate changes.

Homepage photography: [Ninthgrid on Pexels — office meeting](https://www.pexels.com/photo/casual-office-meeting-in-lagos-nigeria-30688593/)
and [team collaboration](https://www.pexels.com/photo/team-collaboration-in-modern-office-setting-30688909/).
