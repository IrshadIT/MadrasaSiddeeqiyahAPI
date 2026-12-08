# Release readiness

**Status: HOLD — not production-ready.** This status is based on the local source review and GitHub state observed on 2026-10-24.

## Gate matrix

| Gate | Status | Required evidence/action |
|---|---|---|
| Release build | PASS locally | Primary API Release build completed with 0 warnings/errors. |
| Automated API tests | PARTIAL | The isolated PR worktree passes 12/12; add the test project to the proposed PR branch and require the test job. The primary checkout still has no test project. |
| Frontend lint/build | PASS locally | Both local work areas pass after fixes. The remote PR run has not checked the frontend. |
| Dependency audit | PASS locally | NuGet and npm report zero vulnerable packages in both local work areas. Remote refs have not received the local updates. |
| GitHub CI on latest proposed code | NOT RUN | Existing PR head Actions run is build-only and predates local fixes. Push is outside this review's scope. |
| CodeQL / dependency review / Sonar | NOT RUN | Baseline workflow files are local only; Sonar is optional and not configured. |
| Independent review | FAIL / MISSING | GitHub has no submitted review or inline review threads for PR #1. |
| Default/base branch strategy | BLOCKED | GitHub default is `main`, PR base is `master`, and the refs have unrelated histories. |
| Branch protection coverage | BLOCKED | The supplied active Copilot ruleset targets only `~DEFAULT_BRANCH` (`main`); PR #1 targets `master`. The supplied rules do not require independent approval or the proposed status checks, and live branch-protection details were not available. |
| Production secrets/configuration | BLOCKED | Deployment values and secret-store evidence were not provided; no real secrets should be placed in source. |
| Public finance data policy | BLOCKED | Decide whether names, exact donation details, receipts, expense descriptions and staff identifiers may be public. |
| Login/admission abuse controls | BLOCKED | Choose trusted proxy/rate-limit and admission anti-abuse policy. |
| JWT revocation semantics | REVIEW REQUIRED | Demoted/deleted accounts and password changes do not revoke existing tokens before their 30-minute expiry; decide whether to add security-stamp/token-version validation. |
| Database migration and rollback | BLOCKED | Validate a controlled production migration and restore/rollback process on staging. |
| Runtime staging smoke test | NOT RUN | No deployment target was identified; local DB/API was not touched. |
| Browser UI smoke test | BLOCKED | Computer-use could not verify the active browser URL. |
| Workflow YAML validation | PARTIAL | Action refs and workflow structure were manually inspected; `actionlint` and a YAML parser are unavailable in this environment. GitHub must run the workflows after the local changes are pushed. |

## GitHub and branch facts

- Repository: `IrshadIT/MadrasaSiddeeqiyahAPI`.
- Default branch: `main`; application source and open PR base: `master`.
- PR #1: `Harden authentication and finance validation`, `fix/p0-security` → `master`, open, mergeable, 5 commits, 10 changed files.
- Latest observed PR head: `71fa5d35cd07cda795f4f2de28bd1cc468702539`.
- Latest observed GitHub Actions run: `40094061878`, successful `.NET CI` build. It did not run test or frontend jobs.
- Independent reviews and inline threads: none submitted.
- Branch protection detail could not be verified with the connected account; do not assume required checks or approval rules are active.
- Supplied archive duplicates were hash-identical. A separate supplied response JSON contained an administrator bearer token that was expired at review time; the token is intentionally omitted. Rotate the deployed signing key if that token was shared outside trusted systems or the key may still accept it.

## Local change ownership

- Primary checkout `chore/devsecops-baseline` contains the proposed CI/CodeQL/Dependabot/docs baseline plus frontend fixes. Some baseline files are staged and other edits are unstaged. `.continue/` remains untracked and untouched.
- Detached review checkout `MadrasaSiddeeqiyahAPI-security-pr-review` contains isolated PR-head security fixes, a new test project, frontend dependency updates, and setup documentation.
- Both sets of work remain local and uncommitted. No push, merge, deployment, database mutation or GitHub setting change was performed.

## Release sequence

1. Resolve the canonical branch and review the unrelated `main`/`master` trees.
2. Review and merge only the combined security fixes after the actual PR branch receives green build, test, frontend, CodeQL and dependency checks plus independent approval.
3. Confirm production secret-store values and approved public-data/retention policies without posting secrets in GitHub.
4. Rehearse controlled migrations and rollback against a restored staging database; do not run Development seeds in production.
5. Deploy to staging, run HTTP/browser/API smoke tests, validate telemetry/alerts, then obtain explicit release approval before production.
