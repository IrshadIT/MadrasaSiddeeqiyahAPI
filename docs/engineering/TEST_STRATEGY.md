# Test strategy

## Current verification

| Area | Result | What it establishes |
|---|---|---|
| Primary checkout .NET Release build | PASS — 0 warnings, 0 errors | The current baseline source restores and compiles. |
| Primary checkout `dotnet test` | NO TEST PROJECT | A successful command here is not evidence that tests ran. |
| Primary checkout frontend lint/build | PASS | ESLint and TypeScript/Vite production build succeed locally. |
| Primary checkout npm audit | PASS — 0 vulnerable packages | The locked frontend dependency graph has no findings at this audit snapshot. |
| Primary checkout NuGet audit | PASS — 0 vulnerable packages | The API dependency graph has no findings at this audit snapshot. |
| Isolated PR-head API Release tests | PASS — 8/8 | Focused in-memory regression tests ran; no SQL Server or live services were used. |
| Isolated PR-head frontend lint/build | PASS | Current isolated UI source and refreshed lockfile pass locally. |
| Isolated PR-head npm and NuGet audits | PASS — 0 vulnerable packages | Both project graphs have no findings at this audit snapshot. |
| Python workflow compile/smoke | PASS — 4 modules, 4 trace stages | It executes deterministically without network services; the response is still a generic mock. |
| GitHub PR #1 | PASS — build only | Latest observed Actions run `40094061878` succeeded at head `71fa5d3`; no tests or frontend checks ran remotely. |
| Browser/UI smoke test | BLOCKED | Computer-use could not verify the browser URL; no controls were submitted. |
| API/database integration smoke test | NOT RUN | The active API's database target was not verified as safe for requests. |

## Regression tests in the isolated PR worktree

`MadrasaSiddeeqiyahAPI.Tests` uses EF Core InMemory and currently covers 12 regression cases:

1. Public student creation cannot mark Aadhaar identity verified.
2. A valid format/checksum response does not claim identity verification or return a verification timestamp.
3. CSV export neutralizes formula prefixes in name, phone, course and status fields.
4. Student page size is capped at 100.
5. Main-campus totals include legacy `Main Campus` expense and donation rows for both list and by-id queries.
6. User creation rejects unsupported roles and passwords shorter than 12 characters.
7. The final administrator cannot be demoted or deleted.
8. The active account cannot be deleted or demoted, and a stale admin token cannot remove the final database admin.
9. Non-ASCII numeral strings are rejected without a checksum-index exception.
10. Student updates accept only empty, masked, or checksum-valid Aadhaar values.
11. Existing client-claimed verification is cleared on student update.
12. Unsupported student statuses are rejected by single and bulk service methods.

These are service/controller regression tests, not end-to-end HTTP tests. They do not validate SQL Server behavior, migrations against production-sized data, JWT middleware, actual authorization policies, deployment configuration, browser accessibility, or third-party identity validation.

## Required additions before production

- HTTP-level authentication tests for missing/invalid credentials, valid login, token expiry, wrong roles, registration authorization and password change.
- SQL Server integration tests for migrations, serializable admin protection, unique usernames, campus aliases, and transaction totals.
- API tests for every student status endpoint, empty/null bulk payloads, validation boundaries, pagination limits and CSV edge characters/control sequences.
- Finance API tests defining the approved public disclosure contract and fiscal-year calculation.
- Frontend component or browser tests for admission, login, user management, filters, status updates and CSV downloads.
- A staging smoke suite against disposable seeded data, followed by approved production health/readiness checks and a rollback exercise.

Never point tests at the developer's `MadrasaDB` or production data. Do not treat compile success, skipped tests, or an earlier commit's check as evidence for the latest head.
