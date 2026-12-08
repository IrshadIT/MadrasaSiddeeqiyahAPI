# CI / DevSecOps Starter Pack

Prepared for `IrshadIT/MadrasaSiddeeqiyahAPI` based on the publicly visible `.NET CI` workflow and the latest PR context shared in this conversation.

## Included

- `.github/workflows/ci.yml`: .NET 8 restore/build pipeline, tests for discovered test projects, frontend lint/build/npm audit, and a clear warning when no test project exists.
- `.github/workflows/codeql.yml`: C# and TypeScript CodeQL analysis on PRs and pushes to `main`/`master`, plus a weekly scan.
- `.github/workflows/dependency-review.yml`: PR-time dependency-change review that fails on newly introduced moderate-or-higher vulnerability findings. Requires GitHub dependency graph support.
- `.github/dependabot.yml`: weekly NuGet and GitHub Actions dependency update PRs.
- `.github/pull_request_template.md`: consistent engineering/security review checklist.
- `.github/ISSUE_TEMPLATE/bug_report.yml`: structured bug reports that warn contributors not to disclose secrets.
- `SECURITY.md`: repository-level vulnerability reporting and disclosure guidance.
- `optional-workflows/sonarqube-cloud-dotnet.yml`: SonarQube Cloud workflow. It is outside `.github/workflows` on purpose; only activate after its account/project/token/variables are configured.
- `docs/engineering/ORG_READINESS.md`: executive-level implementation order and governance.
- `docs/engineering/SONARQUBE_SETUP.md`: step-by-step Sonar activation.

## Install safely

1. Resolve the `main` versus `master` base/default-branch mismatch before setting branch rules.
2. Extract the archive to a temporary folder and compare the files with the repository; do not blindly overwrite unreviewed files.
3. Copy the contents of the `.github` folder into the repository's `.github` folder. Back up the existing `ci.yml` first.
4. Copy the `docs` folder if you want the governance documentation in the repo, and copy `SECURITY.md` to the repository root.
5. Do not copy the optional Sonar workflow into `.github/workflows` until SonarQube Cloud setup is complete.
6. Commit the workflow/config changes on a new branch, open a PR, and check the exact latest-commit runs.
7. Configure repository settings manually as detailed in `docs/engineering/ORG_READINESS.md`.

## Important limits

- I have not changed your GitHub repository settings, branch rules, SonarQube Cloud project, or secrets. Those require authenticated account actions and, for Sonar, a real project/token.
- The bundle is a configuration starter pack, not proof that the workflows have run in your repository. Run them and verify the results before selecting checks as required.
- CI warns if no test project is found; it does not pretend unit tests passed. The isolated PR worktree has a genuine test project, but it must be present on the PR branch before its test result can count as a GitHub gate.
- The bundle intentionally does not implement deployment because the hosting platform and deployment environments have not been identified.
- Actions in the active and optional workflows are pinned to verified full-length commit SHAs, with the release tag in a comment. Review Dependabot's upstream tag and SHA changes before merging them.
