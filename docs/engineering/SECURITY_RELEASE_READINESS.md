# Security and release readiness findings

Review date: 2026-10-25  
Decision: **HOLD**

This records the implementation sprint and its evidence. It is not a production approval, legal-compliance opinion, financial audit, staging sign-off, or remote CI result.

## Corrected in this worktree

| Finding | Change |
| --- | --- |
| Public finance responses disclosed detailed donor and expense records | `FinanceController` now requires the Admin role for transaction lists. The public `FinanceSummaryDto` exposes lifetime aggregates and campus/student counts only. `FinanceService` applies deterministic date/ID ordering, a default page size of 20, and a maximum of 100 for administrator lists. `PublicTransparency.tsx` consumes the aggregate-only contract and no longer calls private detail endpoints. |
| Finance wording implied audited cash and an annual target without an approved fiscal period | The public contract uses `LifetimeDonationsReceived`, `LifetimeExpensesRecorded`, and `RecordedNetDifference`. The UI explicitly says this difference is not cash on hand, bank balance, or an audited statement. Annual remaining-budget figures were removed. |
| Existing JWTs could retain stale roles after account changes | `User.SecurityStamp` and `User.IsActive` are checked against the database on every bearer-token validation. Password changes, administrator password/role/active-state changes rotate the stamp. Deleted, inactive, stale, malformed, wrong-signature, wrong-issuer, wrong-audience, and expired tokens are rejected. Current roles and usernames are loaded from the account record. A request that already passed validation when an account change commits can finish; later requests fail. |
| Account lifecycle could leave no active administrator | Admin account updates and deletion use a serializable relational transaction and prevent disabling, demoting, or deleting the last active administrator. The account used for the current request cannot disable, demote, or delete itself. The user administration UI now displays and toggles account status. |
| Fresh production databases lacked a supported campus setup path | Normal production startup does not call migrations or development demo seeding. An empty Users table requires explicit bootstrap credentials from secure configuration; `POST /api/campus` is admin-only, validates supplied campus data, and initializes derived finance totals to zero. No real campus information was invented. |
| Public campus responses included staff identities and contact details, precise location/map data, and budget/lifetime totals | `CampusDto` and the public campus page now expose only campus name/code, city/state, and aggregate student capacity/enrollment. Staff, phone, exact address/coordinates/maps, annual budget, and transaction-derived campus totals are omitted from server responses and the UI. The Campus endpoint OpenAPI summary now matches that reduced response. |
| Public login, admission submission, and Aadhaar format-check endpoints had no throttling; bulk updates were unbounded | Configurable fixed-window policies return generic HTTP 429 responses for login and both public admission POST routes. Limits use the direct remote peer IP; the API does not trust arbitrary `X-Forwarded-For`. Bulk student updates cap input at 500 IDs, deduplicate identifiers, validate status, and return the number of distinct matching students updated. |
| Public admission UI implied real Aadhaar identity verification and supplied a synthetic sample number | Synthetic sample entry and UIDAI-verification claims were removed. UI, API responses, and DTO mapping distinguish local format/checksum checks from identity proof. Public writes cannot set verified flags; returned Aadhaar values are masked. |
| Public health response disclosed deployment environment and database connection detail | The health response now contains only a status field. The readiness route still returns HTTP 200/503 based on database connectivity and should be restricted to trusted health-probe ingress or protected at the hosting layer. |

The account schema migration is `20261024182348_AddUserSecurityState`. It was generated from the model with a synthetic, unreachable design-time connection string. It has **not** been applied to an application database. The local test fixtures use only isolated, generated EF InMemory databases; they do not establish SQL Server transaction, migration, or query-provider compatibility.

## Disclosure, retention, and accounting policy required

The safe default is to publish aggregate totals only. Individual donor identities, exact gift amounts and dates, purposes, receipts, expense descriptions, and staff identifiers remain private to administrators. The reduced campus directory still exposes campus name/code, city/state, enrollment, and capacity; management must approve those exact public fields before production. Management must approve a field-by-field disclosure policy before any itemized record is made public. Management must also define retention periods, access/export authorization, deletion rules, and handling for backups and legacy unmasked Aadhaar values. No legal or regulatory compliance has been verified.

The public aggregate labels represent lifetime sums of the records currently stored. They do not establish completeness, reconciliation, restricted-fund treatment, liabilities, cash on hand, bank balance, audit status, or a fiscal-year result. The fiscal-year start date, donation designation rules, target semantics, and cash/accounting definition remain unapproved. No annual remaining-budget figure is calculated.

## Production migration and provisioning procedure

This is an operator runbook, not an instruction to execute against a live system during this review.

1. Obtain management approval for the release, privacy policy, operational owner, and downtime/maintenance window. Obtain independent security and finance review.
2. Identify the exact target environment and database using an approved secret/configuration provider. Do not paste connection strings or JWT keys into a terminal transcript, issue, or report.
3. Take a database backup and verify a restoration into a separate, access-controlled staging database before migration. Confirm a named owner, retention period, and recovery point.
4. Generate and review the SQL migration script using the pinned local EF tool. Confirm it only adds `Users.IsActive` with default `true` and `Users.SecurityStamp` with SQL Server `NEWID()` defaults. Review the script and target migration history before approval.
5. Apply the approved migration once using a controlled deployment identity while API instances are stopped or on a compatible release. Do not use production app startup to apply it.
6. For a database with no users, run a single API instance with one-time `AdminBootstrap:Username` and `AdminBootstrap:Password` supplied through the deployment secret provider. Confirm the admin account through the application, then remove the bootstrap password configuration. Do not start multiple instances against an empty Users table; they may race to create the first unique username.
7. Sign in as the provisioned administrator and create real campuses through `POST /api/campus` using values approved by the organization. Verify the returned campus record and public aggregate page. Do not add seed or invented records to production.
8. Run authenticated and anonymous HTTP smoke tests, CORS checks from the actual frontend origin, TLS/ingress checks, backup verification, and application health checks in staging before a controlled production rollout.

Rollback is a coordinated release decision. Prefer rolling the application forward after a failed deployment. The previous application can ignore the two new columns, but the new application requires them. Do not apply the migration's `Down` operation while running the new application. If a database restore is needed, restore the verified pre-change backup under the approved recovery plan and account for transactions written since that backup.

## Outstanding risks and decisions

| Priority | Remaining item | Required evidence or decision |
| --- | --- | --- |
| P0 | This migration and SQL Server behavior have not been validated on the target provider | Review generated SQL, apply to disposable SQL Server/staging, run migration and auth lifecycle tests against that provider, verify backup restoration and rollback plan. No database was accessed in this sprint. |
| P0 | No production environment or real configuration was supplied | Validate the real secret provider, DB connectivity, exact CORS origins, trusted TLS termination, health checks, rate limits, and HTTP smoke tests in staging. Do not treat `.invalid` CI URL or test credentials as deployment configuration. |
| P1 | Browser JWT remains in `localStorage` | XSS could read a bearer token. Do not switch to cookies piecemeal. Design a same-site `HttpOnly; Secure` session/BFF approach with CSRF defenses, refresh/revocation behavior, CORS and domain review, then migrate UI and API together. Review CSP, dependency posture, and browser error paths as part of that work. |
| P1 | Administrator login is password-only and no MFA/identity provider or sole-admin break-glass recovery is configured | Choose an approved identity/MFA design or compensating managed-access control. Define and test recovery for a locked-out sole administrator without undocumented database edits before exposing admin access. |
| P1 | No deployment security-header or trusted TLS-termination configuration is in this repository | The API redirects HTTPS outside Development but does not set HSTS; no frontend host/CSP configuration exists. The source scan found no `dangerouslySetInnerHTML`, `innerHTML`, `eval`, or `new Function` use, but that does not replace CSP. Confirm the actual proxy/hosting topology and configure/test HSTS at the TLS terminator and a restrictive CSP plus frame, MIME-sniffing, and referrer policies at the frontend host. |
| P1 | No trusted-proxy or shared rate-limit configuration is present | The in-process limiter intentionally keys on the direct peer and ignores forwarded headers. Confirm the ingress path and configure only enumerated trusted proxies. If the API runs multiple replicas, use a shared gateway/distributed limiter because each process has its own counters. CAPTCHA/email verification controls are also not configured; per-IP limits do not prevent distributed abuse. |
| P1 | Legacy Aadhaar data may still exist unmasked in stored rows or backups | The API masks values returned from the service and never reports identity verification from legacy flags. An authorized data owner must assess historical storage/backups and approve retention or remediation; this review did not inspect the database. |
| P1 | .NET 8 support ends 2026-11-10 | Complete the separately planned .NET 10 LTS migration and stage it before the support deadline. See [DOTNET10_MIGRATION_PLAN.md](DOTNET10_MIGRATION_PLAN.md). |
| P1 | External CI has not tested this uncommitted worktree | After the owner preserves/reviews these changes, run the repository's PR checks and resolve any failure. No commit, push, merge, deployment, or GitHub settings change was made. |
| P1 | Repository automation is limited to the CI workflow | `.github/workflows` contains only `ci.yml`; no CodeQL, dependency-review, or Dependabot automation is configured. The CI now audits NuGet and npm dependencies, but static code analysis and automated dependency-update policy still need an organization decision and remote validation. |
| P1 | Independent reviewer and policy owners have not approved | Require a second security reviewer, finance owner, data/privacy owner, and release owner before readiness can be reconsidered. |
| P2 | Public readiness endpoint probes database connectivity for every anonymous request | Keep it behind trusted health-probe ingress or change to a low-impact liveness check with a separate private readiness probe; validate hosting behavior in staging. |

## Test-to-finding map

The tests are in `MadrasaSiddeeqiyahAPI.Tests/SecurityRegressionTests.cs` and `MadrasaSiddeeqiyahAPI.Tests/ApiSecurityIntegrationTests.cs`.

| Test coverage | Finding demonstrated |
| --- | --- |
| Public write cannot set Aadhaar verification; checksum is not identity proof; non-ASCII digits rejected; masked values accepted; malformed legacy identifiers are redacted; CSV formula prefixes neutralized | Admission identity-data and export safety |
| Public finance summary has aggregate-only JSON; anonymous finance detail requests are 401; authenticated admin receives a bounded page; public campus JSON omits private location/contact/budget/transaction fields | Finance/campus privacy and HTTP authorization |
| Valid login/profile; wrong signature, malformed token, expiry, issuer, audience, or required subject rejection | JWT validation pipeline |
| Password change, role demotion, disable, or delete invalidates a prior token; other active admin remains authorized | Account lifecycle and server-side revocation |
| Last active admin cannot be disabled/deleted; current account cannot demote/delete itself; unsupported roles and weak passwords rejected | Account management invariants |
| Production initializer declines migration/demo-data callback; no campus exists in an empty isolated fixture; admin campus creation, invalid input, and duplicate handling | Production startup gate and first-campus workflow |
| Login/admission policies return 429 then allow traffic again after the window; Aadhaar format-check route also returns 429 after its configured limit | Abuse throttling and recovery |
| Public health response contains only status and omits environment, database detail, and server timestamp | Health endpoint response minimization |
| Expense and donation page size, total pages, date/ID tie-breaking, and the 100-row cap | Bounded authorized finance queries |
| Bulk batch exceeds maximum rejection, invalid status rejection, distinct match count | Student bulk-operation limits |
| Finance/campus calculations against EF InMemory | Service calculations only; not evidence of SQL Server translation or transaction isolation |

No fiscal-period boundary test exists because the organization has not defined a fiscal period and the annual calculation was removed rather than guessed.

## Verification record

Final local verification on 2026-10-25 ran against this uncommitted worktree:

- `dotnet tool restore` and `dotnet restore .\MadrasaSiddeeqiyahAPI.sln`: exit 0.
- `dotnet build .\MadrasaSiddeeqiyahAPI.sln --configuration Release --no-restore`: exit 0; 0 warnings and 0 errors.
- `dotnet test .\MadrasaSiddeeqiyahAPI.sln --configuration Release --no-build --logger "console;verbosity=minimal"`: exit 0; 28 passed, 0 failed, 0 skipped (19 seconds).
- Vulnerability audits for the API and test projects with `dotnet list ... package --vulnerable --include-transitive`: exit 0; both reported no vulnerable packages using the configured NuGet sources.
- `npm ci --include=dev --bin-links=true`: exit 0; npm reported 0 vulnerabilities.
- `npm run lint`: exit 0.
- `npm run build` with `VITE_API_BASE_URL=https://api.example.invalid/api`: exit 0; TypeScript and Vite production build succeeded. The reserved .invalid endpoint is only build input, not a deployment test.
- `npm audit --audit-level=high`: exit 0; reported 0 vulnerabilities.
- Earlier local checks: pinned EF tool restore succeeded; EF reported no model changes since the latest migration; missing and non-HTTPS production API URL guards failed closed as expected; appsettings JSON and project XML parsed; YAML parsed with Prettier. `actionlint` is not installed.
- `git diff --check`: exit 0; Git printed CRLF normalization warnings for HealthController, CampusesPage, and PublicTransparency.

No application database was accessed or migrated. EF InMemory integration tests do not prove SQL Server migration, transaction-isolation, or query-provider behavior. No coverage percentage is claimed. Local checks do not validate the deployed secret provider, CORS ingress, staging behavior, or remote CI for these uncommitted changes.

## Source and remote review state

Required local branch: `fix/p0-security-followup-20261024`. Local HEAD is `71fa5d35cd07cda795f4f2de28bd1cc468702539`; no upstream is configured. Final Git counts: 0 staged paths, 36 tracked unstaged paths, and 12 untracked files (48 paths total). Preserve prior user edits.

As rechecked on 2026-10-25, PR #1 is open and marked mergeable at `IrshadIT/MadrasaSiddeeqiyahAPI`. It targets `master`, while the repository default branch is `main`. Its remote head is `fix/p0-security` at `71fa5d35cd07cda795f4f2de28bd1cc468702539`, the same commit as local HEAD; it does not contain this worktree's uncommitted changes. GitHub currently reports two successful “Build solution” checks for that remote SHA and no commit statuses. The newest PR conversation comment says no checks were reported, so that statement is stale relative to the current check data. There are no submitted PR reviews or inline review threads. The conversation comments still require production configuration, staging validation, and independent approval. No PR metadata or remote settings were changed.