# Pipeline operating model

```text
Developer branch
    |
    +-- push or open/update PR --------------------------+
    |                    |                  |           |
    v                    v                  v           |
.NET CI: restore,    Frontend CI: npm ci,  CodeQL: C# + |
Release build,       lint, build, npm audit TypeScript   |
tests when present                      analysis        |
    |                    |                  |           |
    +--------------------+------------------+           |
                                                       PR only
                                                         v
                                                 Dependency Review
                                                         |
                                                         v
                 Required checks on latest SHA
                 - Build and test
                 - Frontend build and lint
                 - Analyze C# (CodeQL)
                 - Analyze TypeScript (CodeQL)
                 - Dependency Review
                 - SonarQube Cloud analysis (after activation)
                              |
                              v
                 Independent reviewer approval
                 Security + migration + CORS review
                              |
                              v
                          Merge PR
                              |
                              v
                Re-run CI/CodeQL on target branch
                              |
                              v
          Separately approved staging/production deployment
          (not implemented until hosting target is chosen)
```

## Check semantics

- **Build:** verifies source restores and compiles in Release. It does not prove runtime correctness.
- **Tests:** execute automated tests only when a test project is found. The current starter emits an explicit warning if none exists, because a skipped test suite is not a passing test suite.
- **Frontend checks:** install the locked dependency graph, run ESLint and the production TypeScript/Vite build, and fail for high-severity npm audit findings.
- **CodeQL:** static application security analysis for C# and TypeScript code. It does not replace dependency alerts, secret scanning, review, or runtime tests.
- **Dependency Review:** analyzes dependency changes introduced by a PR and fails when a changed dependency introduces a moderate-or-higher vulnerability. Existing vulnerability inventory is handled by Dependabot alerts and the dependency graph.
- **SonarQube Cloud:** code-quality analysis and Quality Gate; requires project linkage, repository settings, and `SONAR_TOKEN` before activation.
- **Dependabot:** finds dependency updates and security fixes and proposes pull requests; review and CI still need to pass.
- **Branch rules:** make checks/review mandatory; a workflow existing in the repository does not automatically make it a merge requirement.

## Check names to choose after their first successful runs

| Purpose | Expected job/check name |
|---|---|
| .NET restore/build and available tests | `Build and test` |
| Frontend dependency install, lint, and production build | `Frontend build and lint` |
| C# static analysis | `Analyze C# (CodeQL)` |
| TypeScript static analysis | `Analyze TypeScript (CodeQL)` |
| PR dependency review | `Dependency Review` |
| SonarQube Cloud Quality Gate | `SonarQube Cloud analysis` |

GitHub may display a workflow prefix beside the job name. Choose the actual check offered in the branch rules UI, not an imagined label. Active and optional workflows pin actions to full commit SHAs and include release tags in comments; review Dependabot's proposed SHA changes before merging.
