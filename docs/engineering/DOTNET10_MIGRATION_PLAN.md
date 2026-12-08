# Separate .NET 10 LTS migration plan

Status: planned; not started. Keep this work on a separate branch after the current security changes are preserved and reviewed. Suggested branch: `upgrade/net10`.

## Deadline and runtime inventory

As of 2026-10-25, Microsoft lists .NET 8 LTS support through **2026-11-10** and .NET 10 LTS support through **2028-11-14**. The .NET 8 support deadline is imminent; assign an owner and schedule a release immediately. Refer to the [official .NET support policy](https://dotnet.microsoft.com/en-us/platform/support/policy) for servicing updates.

The inspected workstation has .NET SDKs `8.0.400` and `10.0.203`. Installed shared runtimes include `Microsoft.AspNetCore.App` and `Microsoft.NETCore.App` `10.0.7`; this runtime is behind the latest .NET 10 servicing release listed by Microsoft on 2026-10-13. Install and patch a current supported .NET 10 SDK/runtime before using this workstation as migration evidence. No `global.json` pins an SDK.

## Current project and dependency inventory

| Area | Current state | Migration action |
| --- | --- | --- |
| API | `MadrasaSiddeeqiyahAPI.csproj`, `net8.0` | Move to `net10.0`; build and publish on a current .NET 10 SDK. |
| API regression tests | `MadrasaSiddeeqiyahAPI.Tests.csproj`, `net8.0` | Move to `net10.0`; update test host/runtime packages as a compatible set. |
| EF Core | SQL Server, Design, Tools `8.0.32` | Align all EF runtime/design/tool packages and the local `dotnet-ef` tool with a supported `10.0.x` patch. Review generated model snapshots and migration scripts; do not apply database changes as part of a target-framework-only upgrade. |
| Authentication | JwtBearer `8.0.32`; `System.IdentityModel.Tokens.Jwt` `8.23.0` | Check ASP.NET Core 10 compatibility and current advisories; keep token issuer/audience/signature/claim validation and revocation tests passing. |
| Observability | OpenTelemetry packages `1.20.1` | Check vendor support and package release notes for .NET 10; upgrade together only as needed and audit the resulting dependency graph. |
| Other API packages | FluentValidation ASP.NET Core `11.3.1`; Swashbuckle `6.4.0` | Verify ASP.NET Core 10 compatibility, warnings, startup, generated OpenAPI, and current advisories. |
| CI | `.github/workflows/ci.yml` installs .NET `8.0.x` | Change to supported .NET `10.0.x` only on the migration branch; keep Release build, test result upload, and NuGet audit gates. |
| Hosting / containers | No Dockerfile, compose file, `azure.yaml`, Bicep, or Terraform file was found in the repository inventory | Identify the actual external host/runtime image and deployment owner. Confirm its .NET 10 runtime, TLS/forwarded-header behavior, environment settings, and rollback image before rollout. |
| Frontend | React/Vite; API URL supplied at build time | Keep API contract and HTTPS build validation. Run browser/API smoke tests against the migrated API and actual frontend origin. |

The repository pins `dotnet-ef` `8.0.32` in `.config/dotnet-tools.json` for the current migration work. The separate migration must update this pin and the EF packages together. The workstation previously had a global EF CLI `10.0.6`, which is not the repository's current EF version; use the repository's pinned tool, never an unreviewed global CLI.

## Migration sequence

1. Preserve and independently review the security branch; resolve its approval, SQL Server staging, privacy, and release blockers first. Do not combine a runtime major upgrade with those changes.
2. Create `upgrade/net10` from the approved base after the security changes are preserved. Add an SDK pin with a supported `10.0.x` feature band and documented servicing policy.
3. Change both API and test target frameworks to `net10.0`; update CI to install the matching .NET 10 SDK. Keep the frontend and API changes limited to compatibility fixes required by the runtime upgrade.
4. Align EF Core SQL Server, Design, Tools, local `dotnet-ef`, and the test host package on the same current `10.0.x` patch. Review JwtBearer, JWT, OpenTelemetry, FluentValidation, and Swagger package support and advisories before changing versions.
5. Restore from a clean checkout; build Release; run every API unit and HTTP integration test on .NET 10; run package audit; generate and review (but do not apply) a migration script to detect unintended schema differences.
6. Validate hosting in an isolated environment with a production-like SQL Server backup/restore, existing production-shaped data, token login/revocation, anonymous/public API responses, CORS/TLS/proxy behavior, rate limiting, campus provisioning, and health/startup behavior.
7. Run the production frontend build with the actual approved HTTPS API URL, then browser smoke tests for admission, login, admin workflows, public finance summary, and campus directory. Do not publish the reserved `.invalid` CI artifact.
8. Run load and graceful-shutdown checks, verify telemetry/log privacy, confirm a rollback image and database recovery plan, obtain independent reviewers, then schedule a staged canary and production rollout with the release owner.

## Acceptance criteria

- API and test projects target `net10.0`; the SDK/runtime and all framework-sensitive dependencies are supported and patched.
- Clean restore, Release build, all tests, dependency audits, and CI pass on the migration branch.
- SQL Server migration diff contains no accidental schema changes; production database has been backed up and restore-tested before any approved operation.
- Auth, account stamp revocation, privacy projection, authorization, rate-limit recovery, campus provisioning, and current public UI behaviors pass integration/smoke tests.
- Actual hosting image/runtime, frontend origin, CORS, TLS termination, and trusted-proxy list are verified in staging.
- The .NET 8 end-of-support deadline has a named release owner and a deployment plan completed before 2026-11-10.
