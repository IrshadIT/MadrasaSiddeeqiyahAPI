# Repository Engineering Readiness — MadrasaSiddeeqiyahAPI

## Executive position

The published PR workflow restores and builds the .NET 8 solution. The proposed baseline adds frontend lint/build and C# plus TypeScript CodeQL analysis, but none of those checks count as complete until they run on the intended branch. The primary `chore/devsecops-baseline` checkout still has no test project. An isolated review checkout of PR #1 now contains an 8-test API project, but it is local and has not run on GitHub.

The current repository's default branch is `main`, while PR #1 targets `master`. These refs have unrelated histories, and the current `main` tree contains generated IDE/build output instead of the application source. Resolve this mismatch before adding branch rules or merging. A three-dot comparison (`main...master`) requires a common ancestor and fails here; compare the tree snapshots directly until the branch strategy is resolved.

## Current snapshot (2026-10-24)

- Local checkout `chore/devsecops-baseline` is based on `origin/master`. Its Release build, frontend lint/build and local NuGet/npm audits pass. The local baseline workflows and documentation have not been run on GitHub.
- PR #1 is open and GitHub reports it mergeable. Its latest observed Actions run (`40094061878`) passed a .NET build at head `71fa5d35cd07cda795f4f2de28bd1cc468702539`; it did not run tests or frontend checks. Formal review submissions and inline review threads are empty.
- The supplied Copilot review ruleset is active for `~DEFAULT_BRANCH` (`main`), but PR #1 targets `master`; its rules do not require independent approval or the proposed CI checks. Live branch-protection details could not be verified.
- The isolated local PR-head checkout passes 12/12 API regression tests, frontend lint/build, and NuGet/npm audits. These local changes are uncommitted and unpushed; they do not change remote PR status.
- See [Engineering findings](ENGINEERING_FINDINGS.md), [Test strategy](TEST_STRATEGY.md), [Security review](SECURITY_REVIEW.md), and [Release readiness](RELEASE_READINESS.md) for exact evidence and remaining gates.

## Target PR pipeline

1. Pull request opens, synchronizes, reopens, or becomes ready for review against the canonical base branch.
2. `.NET CI` restores and compiles Release.
3. If a conventional `*Tests.csproj` exists, CI runs `dotnet test` and uploads TRX results. Until a test project exists, CI emits a warning; build-only is not test coverage.
4. CodeQL runs C# and TypeScript static security analysis on PRs and the canonical branches, plus a weekly scheduled scan.
5. SonarQube Cloud analyzes code and waits for the configured Quality Gate after the project, token, and variables are configured. It is deliberately supplied as an optional workflow until those external prerequisites exist.
6. Dependabot proposes NuGet, npm, and GitHub Actions updates weekly; repository security settings enable alerts/scanning where available.
7. A human reviewer evaluates code, security, database changes, and operations. Merge is permitted only when required checks/reviews pass.
8. After merge, CI and CodeQL run against the target branch. Deployment is a separate pipeline and must not be enabled until a hosting target, environment secrets, database migration policy, health checks, and rollback plan are specified.

## Immediate order of operations

### 1. Resolve branch strategy first

GitHub reports `main` as the default branch, but PR #1 targets `master`. Choose exactly one canonical branch:

- If `master` is the intended product branch, verify it contains the intended source, then set repository default branch to `master` under Settings → General → Default branch.
- If `main` is intended, compare the two commit trees directly and review the full diff before changing PR #1's base. These branches have unrelated histories, so `git diff origin/main...origin/master` fails; use `git diff --stat origin/main origin/master` and `git diff --name-status origin/main origin/master` instead.

Do not protect only one branch until this decision is made. The starter workflows trigger on both while the mismatch is resolved.

### 2. Install CI and static analysis workflows

Copy `.github/workflows/ci.yml`, `.github/workflows/codeql.yml`, and `.github/workflows/dependency-review.yml` from this pack to the repository root. The CI checks are `Build and test` and `Frontend build and lint`; CodeQL runs as separate `Analyze C# (CodeQL)` and `Analyze TypeScript (CodeQL)` checks. Confirm each is visible and successful for the latest PR commit before requiring it in branch rules.

CodeQL advanced setup should not be enabled at the same time as a conflicting CodeQL default setup. Choose one approach and use it consistently. This pack uses the advanced workflow option.

### 3. Configure SonarQube Cloud

Use `docs/engineering/SONARQUBE_SETUP.md`. After project creation and repository secrets/variables are present, copy `optional-workflows/sonarqube-cloud-dotnet.yml` to `.github/workflows/sonarqube.yml`. Run it on a PR and confirm the Quality Gate result before making it a required check.

### 4. Enable dependency/security settings

- Keep `.github/dependabot.yml` for weekly NuGet, npm, and GitHub Actions updates.
- In Settings → Code security and analysis, enable the dependency graph, Dependabot alerts, Dependabot security updates, secret scanning, and push protection where offered.
- Enable CodeQL code scanning if using the advanced workflow in this pack.
- Review existing repository history for exposed credentials; rotating a secret does not remove it from Git history.

### 5. Branch ruleset

After the first successful run for every check that you intend to require, create an active ruleset for the chosen canonical branch:

- Require pull requests.
- Require at least one approving review from a different user with write access (if the project is genuinely solo-maintained, this requires adding a reviewer/collaborator or choosing a documented exception).
- Dismiss stale approvals when new changes are pushed.
- Require conversation resolution.
- Require status checks: `Build and test`, `Frontend build and lint`, `Analyze C# (CodeQL)`, `Analyze TypeScript (CodeQL)`, and `Dependency Review`; after Sonar is live, also require `SonarQube Cloud analysis`.
- Require branches to be up to date if that is acceptable for the team's throughput.
- Block force pushes and branch deletion.

Select the exact check names from GitHub's UI after each check has run. Do not guess a required check name. Do not make Sonar required while its workflow is still absent/unconfigured.

### 6. Add a real test suite

The current remote pipeline is build-only. An isolated local review checkout now has `MadrasaSiddeeqiyahAPI.Tests` with 8 in-memory regression tests and passes `dotnet test`; this project is not yet in the remote PR or the primary baseline checkout. Review and transfer that suite into the proposed PR before treating tests as a merge gate. Extend it to cover at least:

- login: missing/invalid credentials, successful login, invalid password;
- registration: unauthenticated request rejected, non-admin registration rejected, permitted admin path;
- password change: missing inputs, wrong current password, same password rejection, successful change, unauthenticated request;
- finance: unknown/blank campus rejected, successful insert, totals derived from transactions;
- authorization: protected endpoints reject unauthenticated and wrong-role requests.

Use a disposable test database or appropriate provider/test doubles. Do not point tests at the developer's real `MadrasaDB` or production data.

### 7. Production release controls

Before any production deployment, confirm the target host and add a separate deployment workflow only after defining:

- staging and production environments with restricted deployment permissions;
- secure JWT key, issuer, audience, database connection, bootstrap provisioning, and CORS values in the host's secret/config store;
- migrations run in an approved deployment step or explicit controlled mechanism, with backups and rollback plan;
- no automatic sample-data seeding in production unless it is explicitly safe and intended;
- health/readiness endpoint, post-deploy smoke tests, logs/alerts, and rollback procedure.

Never put real secrets in `appsettings.json`, workflow YAML, issue text, PR comments, or committed `.env` files.

## PR merge checklist

- [ ] Canonical base branch resolved (`main` vs `master`)
- [ ] `Build and test` passed on the latest PR commit
- [ ] `Frontend build and lint` passed on the latest PR commit
- [ ] Automated tests actually ran on the latest PR SHA (not merely skipped because no test project exists)
- [ ] `Analyze C# (CodeQL)` passed on latest PR commit
- [ ] `Analyze TypeScript (CodeQL)` passed on latest PR commit
- [ ] `Dependency Review` passed on latest PR commit
- [ ] SonarQube Cloud Quality Gate passed, if adopted as required
- [ ] Dependency and secret scanning configured
- [ ] Independent reviewer approval recorded
- [ ] Security, migration/seed, and CORS deployment review completed
- [ ] No unreviewed or unintended files/secret values included

## Operational notes

- Active and optional workflows pin each action to a verified full-length commit SHA and include its release tag in a comment. Dependabot is configured to propose action updates; review the upstream release and new SHA before accepting each update.
- A skipped job is not the same as a successful analysis. Require Sonar only after activating it and confirming it runs on PRs.
- Successful CI from an earlier SHA does not satisfy a latest-SHA check requirement.
- The currently untracked local `.continue/` folder is not included in this pack and should stay out of the PR unless reviewed and intentionally added.
- Deployment is intentionally not automated here because no hosting target or deployment environment has been confirmed.
