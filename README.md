# Madrasa Siddeeqiyah

This repository contains the .NET 8 API, the React/Vite frontend, and a separate Python Writer/Reviewer workflow prototype. The Writer/Reviewer workflow is a deterministic mock; it is not connected to an external model provider or to the web application.

## Local setup

### API

Requirements: .NET 8 SDK and SQL Server 2017 or newer (database compatibility level 140+, required by `TRIM(characters FROM column)` in the campus constraint migration).

The API has no committed database connection string, JWT signing key, or administrator bootstrap password. Configure these in .NET User Secrets for local development:

```powershell
cd MadrasaSiddeeqiyahAPI
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Server=localhost;Database=MadrasaDB;Trusted_Connection=True;TrustServerCertificate=True;"
dotnet user-secrets set "JwtSettings:Key" "<base64-encoded-random-key-of-at-least-32-bytes>"
dotnet user-secrets set "JwtSettings:Issuer" "MadrasaSiddeeqiyah"
dotnet user-secrets set "JwtSettings:Audience" "MadrasaSiddeeqiyahWeb"
dotnet user-secrets set "AdminBootstrap:Username" "<first-admin-username>"
dotnet user-secrets set "AdminBootstrap:Password" "<unique-password-of-at-least-12-characters>"
dotnet user-secrets set "Cors:AllowedOrigins:0" "http://localhost:5173"
dotnet run
```

Generate a new local signing key instead of reusing an example value:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
```

Development startup applies EF Core migrations and inserts illustrative development-only campus and finance data. Those values are not production records. A bootstrap administrator is created only when the Users table is empty; remove the bootstrap password from the runtime configuration after first provisioning. Do not run multiple empty-database API instances during that first bootstrap.

### Production configuration and startup

Provide `ConnectionStrings__DefaultConnection`, `JwtSettings__Key`, `JwtSettings__Issuer`, `JwtSettings__Audience`, and (only for the first empty user table) `AdminBootstrap__Username` and `AdminBootstrap__Password` through a secret/configuration provider. Configure `Cors__AllowedOrigins__0` and additional indexed entries with the exact deployed frontend origins. Keep a trusted SQL Server certificate; do not set `TrustServerCertificate=True` in production. Set `ASPNETCORE_ENVIRONMENT=Production`.

Production startup does not apply schema migrations or insert demo data. Review [the controlled security and release procedure](docs/engineering/SECURITY_RELEASE_READINESS.md) before applying migrations or exposing the API. The migration in this branch has not been applied to any database.

To generate and review a migration script, configure a deployment-only connection for EF design-time tooling and run from the API project directory. Applying it is a separate, approved deployment operation:

```powershell
dotnet tool restore
dotnet ef migrations script 20261018095537_AddFinanceAndCampuses 20261024182348_AddUserSecurityState --output "$env:TEMP\madrasa-security-review.sql"
```

Back up and test restoration of the target database before any approved schema update. Do not use demo seed code or manual database edits to provision a production campus. Create the initial administrator through the secured one-time bootstrap configuration, then use the admin-only campus endpoint (`POST /api/campus`) with approved organizational values.

### Frontend

Requirements: Node.js 22 and npm.

```powershell
cd MadrasaSiddeeqiyahWeb
npm ci --include=dev --bin-links=true
npm run dev
```

Local development may use the loopback API default `http://localhost:5264/api`. A production build requires an explicitly configured absolute HTTPS `VITE_API_BASE_URL`. The CI production-build check uses the reserved `.invalid` host and does not represent a deployed API. No production API smoke test or deployment configuration has been verified.

Public admission checks Aadhaar number format and checksum only. The API stores and returns a masked value, and does not establish identity with UIDAI or another identity provider.

## Verification

From the repository root:

```powershell
dotnet tool restore
dotnet restore .\MadrasaSiddeeqiyahAPI.sln
dotnet build .\MadrasaSiddeeqiyahAPI.sln --configuration Release --no-restore
dotnet test .\MadrasaSiddeeqiyahAPI.sln --configuration Release --no-build
dotnet list .\MadrasaSiddeeqiyahAPI\MadrasaSiddeeqiyahAPI.csproj package --vulnerable --include-transitive
dotnet list .\MadrasaSiddeeqiyahAPI.Tests\MadrasaSiddeeqiyahAPI.Tests.csproj package --vulnerable --include-transitive
cd MadrasaSiddeeqiyahWeb
npm ci --include=dev --bin-links=true
npm run lint
$env:VITE_API_BASE_URL = "https://api.example.invalid/api"
npm run build
npm audit --audit-level=high
```

The engineering findings record the commands actually run for this remediation and the checks that still require a SQL Server, staging environment, remote CI, or management approval.
