# Security review

## Decision

**Not approved for production release.** Local fixes reduce several confirmed risks, but they are uncommitted, unpushed, and isolated from the primary checkout. GitHub PR #1 has not received an independent review submission. Production configuration, public data policy, rate limiting, and the canonical branch still need resolution.

## Confirmed controls in the proposed local PR-head patch

- JWT key, issuer and audience are required; the committed signing-key/admin defaults have been removed by PR #1.
- The PR's public registration path is restricted to administrators and accepts only supported roles. The additional isolated patch applies equivalent role validation to user-management endpoints and applies a 12-character password minimum.
- Account deletion/demotion protections preserve the final administrator and prevent deletion or demotion of the active account.
- Aadhaar format/checksum validation is explicitly separated from identity verification. Write DTOs no longer accept verification flags/timestamps; outputs remain unverified until a trusted identity-provider flow exists.
- Production startup no longer applies schema migrations or development demo seeds in the isolated PR worktree. A design-time EF factory supports a controlled migration job.
- The committed localhost SQL connection string was removed in the isolated PR worktree; production must provide a trusted-certificate connection through secret/configuration management.
- CSV exports neutralize formula/control-leading user text in every column.
- Student list size and status values are bounded/validated.
- NuGet and npm audits on both local work areas report no vulnerable packages after local updates.
- Production CORS allows only explicitly configured origins; absent production origins, cross-origin browser requests are denied.

## Open security and privacy gates

1. **Public financial disclosure:** public finance routes expose donor and staff-related fields. Approve a disclosure/consent policy and minimize public DTO fields before using real data.
2. **Admission privacy:** define notice/consent, Aadhaar purpose, retention/deletion, access logging, encryption/backups and incident response. The current checksum check does not verify identity.
3. **Abuse controls:** add login and admission rate limits/CAPTCHA according to the hosting proxy and threat model. Forwarded IP headers must come only from trusted proxies.
4. **Production configuration:** verify the secret store supplies JWT, database, bootstrap admin and exact CORS values; confirm TLS certificate validation and startup behavior.
5. **Migration/rollback:** rehearse the migration bundle/deployment step against a restored staging backup; verify backup and rollback procedures.
6. **Branch governance:** choose `main` or `master`, resolve their unrelated histories, configure protections only after checks run, and obtain independent approval.
7. **Dependency checks:** refresh and review the updated lockfiles on the actual PR branch; the current remote run predates the local updates.
8. **Operations:** define production hosting, health/readiness monitoring, alerting, log retention, key rotation and least-privilege database access.
9. **Token revocation:** current JWTs retain embedded role claims until their 30-minute expiration, even after a user is changed or deleted. Add a security-stamp/token-version check if changes must take effect immediately.

The supplied active Copilot ruleset is scoped to `~DEFAULT_BRANCH` (`main`), while the application PR targets `master`. The listed rules prevent deletion/non-fast-forward updates and request Copilot review, but do not require independent human approval or the proposed CI checks. A separate supplied JSON contains an administrator bearer token that expired at 2026-10-24 07:55 UTC; the token is omitted. If it was shared beyond trusted systems or the deployed signing key may still accept its signature, rotate the deployed key.

## Current GitHub evidence

As of 2026-10-24, PR #1 (`fix/p0-security` → `master`) is open and GitHub reports it mergeable. The latest observed Actions run at head `71fa5d35cd07cda795f4f2de28bd1cc468702539` succeeded, but it only built the .NET solution. The review-submission list and inline review-thread list were empty. The 12:17 UTC comment stating that no checks had run was stale by the time the 12:28 UTC successful run appeared.

No repository settings, secrets, branch rules, PR metadata, comments, or remote refs were changed in this review.
