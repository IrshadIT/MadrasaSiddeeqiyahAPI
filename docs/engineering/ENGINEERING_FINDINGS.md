# Engineering findings — 2026-10-24

## Scope and evidence

Reviewed the repository files and branch histories, supplied project/review documents, the open GitHub pull request and its discussion/checks, the .NET API, React/Vite frontend, Python workflow, local build/lint/dependency results, and the proposed CI/security configuration.

The three supplied starter ZIP files had the same SHA-256 (`DE4EA01B…A93DAE69`); the duplicated readiness, README-first and Copilot-review JSON files also matched their respective copies. No conflicting attachment version was found. The separate response JSON contains a bearer token; it is not reproduced here and was expired at the time of review (2026-10-24 07:55 UTC).

The working copies are intentionally separate:

- The primary checkout is `chore/devsecops-baseline` at `16d9d95`, based on `origin/master`. It contains the local CI/security baseline and frontend fixes.
- A detached local review checkout is based on PR #1 head `71fa5d3`. It contains the isolated API security fixes, regression tests, frontend dependency fixes, and setup documentation.
- Neither working copy has been committed or pushed. GitHub settings and repository data were not changed. The existing API process and database were not accessed.

## Prioritized findings

| Priority | Finding | Evidence / disposition |
|---|---|---|
| P0 | The current `master` source allows public registration with a caller-selected role, including `Admin`. | Verified in the `AuthController` on `master`. PR #1 adds authorization and role validation, but it is not merged. Do not treat `master` or a deployment as fixed. |
| P0 | The current `master` source contains committed JWT/admin bootstrap defaults. | Confirmed in tracked configuration/source; actual values are intentionally omitted from this report. PR #1 removes these defaults and fails closed without secure configuration. |
| P1 | Aadhaar checksum validity was reported as UIDAI identity verification and client input could set the persisted verified flag/date. | Isolated PR worktree removes verification fields from write DTOs, always returns an unverified identity state, clarifies UI copy, and includes regression coverage. No UIDAI identity provider is integrated. |
| P1 | Application startup applied migrations and populated demo finance/campus rows in every environment. | Isolated PR worktree limits migrations and demo seeding to Development and supplies an EF design-time factory for controlled production migrations. Production database migration was not run. |
| P1 | Admin user management accepted arbitrary roles/short passwords and could delete or demote the last admin or alter the active account. | Isolated PR worktree restricts roles/password length, protects the final admin and active account from deletion/demotion, and serializes relational account-removal checks. Regression tests cover these controls. |
| P2 | JWTs are not revoked when a user is demoted/deleted or changes a password. | Issued tokens carry role claims and remain valid until their 30-minute expiry. The isolated patch blocks self-delete/self-demotion, but immediate revocation needs a token-version/security-stamp design. |
| P1 | Public finance endpoints expose donor names, amounts, purposes, receipt numbers and expense/staff details. | Requires an organizational disclosure/consent policy. Until the approved public fields are defined, treat public finance responses and real production data as a release blocker. |
| P1 | Login and public admission abuse controls are not demonstrated. | No login throttling/CAPTCHA policy or trusted-proxy configuration was found. Do not trust forwarded client IP headers until the deployment proxy is specified. |
| P1 | Public admission collects contact and Aadhaar-related data without a documented retention/consent policy. | Only a masked Aadhaar value is persisted by the service, but the lawful purpose, retention, access, deletion and incident process still need organizational approval. |
| P1 | `master` is not the repository default branch; PR #1 targets `master`, while GitHub reports `main` as default. | The refs have unrelated histories. The `main` tree is primarily generated IDE/build output. Resolve the canonical source branch before applying branch rules or merging. |
| P1 | The supplied active Copilot ruleset targets only `~DEFAULT_BRANCH` (`main`), while PR #1 targets `master`. | Its listed rules cover deletion, non-fast-forward updates and Copilot review (including draft PRs; not review-on-push); it does not require independent human approval or the proposed CI checks. The live branch-protection details could not be verified. |
| P1 | A supplied response JSON contains an expired administrator bearer token. | It expired at 2026-10-24 07:55 UTC. Do not commit or redistribute it. If the token was shared outside trusted systems or the deployed signing key may still accept tokens issued with the old key, rotate that key. |
| P1 | PR #1 has no formal review submission. | GitHub reports the PR open and mergeable, with no submitted reviews or inline review threads. Owner-authored discussion comments are not independent approval. |
| P2 | CI on the remote PR head only builds the .NET solution. | Latest observed Actions run `40094061878` succeeded, but it did not run automated tests or frontend lint/build. Local CI edits have not run on GitHub. |
| P2 | The original solution had no test project. | The isolated PR worktree now has an xUnit project with 8 passing service/controller regression tests. These tests are local and are not yet on GitHub or the primary baseline checkout. |
| P2 | CSV export escaped some names but left other user-controlled cells open to spreadsheet formulas. | Isolated PR worktree escapes all fields and prefixes formula/control-leading values; covered by regression tests. |
| P2 | Campus totals omitted legacy transactions stored under `Main Campus`. | Isolated PR worktree maps the legacy alias to the canonical main-campus record; both list and by-id totals are tested. |
| P2 | Finance `RemainingBudgetNeeded` subtracts all-time donations from an annual goal. | No fiscal-year definition or approved calendar was found. Define the accounting period before changing this business metric. |
| P2 | PR-head package versions included a moderate OpenTelemetry advisory and the frontend lockfile had 15 advisories, 12 high. | Isolated worktree upgrades .NET/OpenTelemetry packages and refreshes semver-compatible npm lockfile versions. Current local audits report zero vulnerable packages. Remote branches remain unchanged. |
| P2 | A clean API checkout requires externally supplied database/JWT/admin configuration, but setup was not documented at the repository root. | Isolated PR worktree removes the committed localhost SQL connection and adds `README.md` instructions using User Secrets/environment configuration. The documented setup was not exercised against a real SQL Server. |
| P3 | `WriterReviewerWorkflow` is a deterministic mock, not a model-backed multi-agent service. | It returns canned/generated text and has no provider integration. Describe it as a prototype until a model/provider, credentials, cost controls and behavior are selected. |
| P3 | Page size was unbounded and status writes accepted arbitrary values on some endpoints. | Isolated PR worktree caps list size at 100 and validates the three supported statuses. |

## Local verification summary

- Primary checkout: Release API build succeeded with 0 warnings and 0 errors; frontend lint/build passed; npm audit found 0 vulnerabilities; NuGet audit found no vulnerable API packages. `dotnet test` found no test project in this checkout.
- Isolated PR-head checkout: Release `dotnet test` passed 12/12; frontend lint/build passed; npm audit found 0 vulnerabilities; API and test-project NuGet audits found no vulnerable packages; `git diff --check` passed.
- Python workflow: all 4 modules compiled and a local CLI-workflow smoke completed with all 4 trace stages. The generated result remains generic and does not meaningfully incorporate the request.
- GitHub PR #1: latest observed `.NET CI` run passed at head `71fa5d35cd07cda795f4f2de28bd1cc468702539`; it was build-only. Reviews and inline review threads were empty.
- Visual/UI smoke review is blocked. Computer-use could not verify the active browser URL, so no form submission or browser-based API test was attempted.
- API/database runtime smoke tests were not run because the existing local API's database target could not be verified as non-production.
