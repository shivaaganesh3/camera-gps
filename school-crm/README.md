# SchoolDesk Family CRM
A working, single-school pilot application with a staff workspace and family-scoped parent portal. Staff manage linked students and families, publish attendance and marks, respond to parent requests, and an administrator can assign account roles and review an audit log. Data is stored in D1 SQLite. No real school records are included.

## Run locally with fictional data
Node.js 24+ (requires node:sqlite); no dependencies or API keys.
```sh
npm test
npm run dev
```
Open the loopback URL printed by the server. The local preview uses an invented owner identity and an in-memory database. It is deliberately NOT a production server or persistent store. Click **Load fictional sample**, then enter a mark or attendance status and use **Preview parent view** to see the matching family. The role-isolation tests exercise real API paths using synthetic staff/parent identities.

## Hosted Site
The actual private preview uses OpenAI ChatGPT Sites' trusted signed-in identity headers (not arbitrary client-supplied role parameters) and Cloudflare D1. Build with `npm run build` and validate with `npm run validate`. The hosting manifest for a new site needs the project identifier assigned by Sites and `"d1":"DB"`; SQL migration files are in `drizzle/`. The portable source does not contain the hosted project's ID, credentials, database or private data.

**Critical:** Keep a fresh Site owner-private until its owner first signs in and initializes the administrator. Only then consider explicit, approved Site sharing to actual account owners. App invitations bind the signed-in verified email to the desired staff or parent role and (for parents) exactly one family. An app invitation alone does not grant access to the owner-private Site, does not send an email, and does not authenticate an account. Separate staff/parent accounts need an end-to-end hosted access review before real use. **Do not deploy the Worker directly on an untrusted public host:** the identity headers must be injected by a trusted authentication gateway that strips untrusted inbound identity headers. For other hosting providers, replace the authentication integration with verified identity/session validation; never rely on HTTP header spoofing or the local preview adapter.

## Use the pilot
1. Administrator signs in while owner-private, loads the fictional sample.
2. Staff creates family and student records, marks attendance by date, publishes assessment scores. Saving updates the same student/day or assessment entry.
3. Admin previews only fictional families; real parent accounts are separately invited with scoped family access.
4. An invited parent sees only their family data and may submit a request. Staff may respond to the parent with separate internal notes that are not returned by parent APIs.
5. Admin can view the latest 100 audit events.

The dashboard shows bounded recent record sets (up to 1,000 students, 500 families, 5,000 recent attendance/mark rows, 500 staff requests). It is a pilot, not a complete archival or multi-school ERP. There is no attendance-device integration, fee collection, SMS, automated messaging, grade calculations, photo upload, external database sync, record deletion or parent invitations sent externally.

## Before real school data
Obtain school approval, a defined operator and data-handling terms, notices and appropriate parent/guardian permission where required. Verify individual hosted identity, role revocation and family relationships (including custody/access restrictions), device/session access, accessibility, secure backups/restoration, retention/deletion, incident response and audit retention. Add pagination/search for the expected school size and a tested export/restore policy. Do not collect real names or marks in the public code repository or development environment. Real-data test must be an authorized, limited, non-public environment.

## Verification
35 automated integration cases run against the same Worker handler using an in-memory SQLite test adapter, including no identity, uninvited actor, origin checks, role separation, fictional-only preview, attendance upsert, mark validation, parent request and private note isolation. Browser preview and hosted D1 deployment are tracked separately; see TEST-RESULTS.md. Tests do not establish production security or legal compliance.
