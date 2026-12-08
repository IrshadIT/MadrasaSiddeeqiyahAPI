# SonarQube Cloud setup for this .NET 8 repository

This repository does not currently publish a SonarQube result. Adding a workflow file is only one part of the setup: a SonarQube Cloud project, token, organization key, and project key must exist first.

## A. Create and link the project

1. Sign in to SonarQube Cloud using your GitHub account.
2. Import `IrshadIT/MadrasaSiddeeqiyahAPI` and create the project.
3. Ensure the repository binding and pull-request analysis are configured in SonarQube Cloud.
4. Copy the exact organization key and project key from SonarQube Cloud. Do not guess them.
5. Generate an analysis token with only the permissions required to analyze this project.

## B. Add GitHub settings

In GitHub repository Settings → Secrets and variables → Actions:

- Add repository **secret** `SONAR_TOKEN` = the token value. Never put this in the repository, a comment, or a workflow file.
- Add repository **variable** `SONAR_ORGANIZATION` = the exact SonarQube Cloud organization key.
- Add repository **variable** `SONAR_PROJECT_KEY` = the exact SonarQube Cloud project key.

Keep the token in Secrets; organization/project identifiers are configuration variables, not credentials.

## C. Activate the workflow

Copy `optional-workflows/sonarqube-cloud-dotnet.yml` to `.github/workflows/sonarqube.yml` at the repository root, then commit and push it on a branch and open/update a PR. The workflow uses SonarScanner for .NET, builds the solution within the analysis window, and waits for the Quality Gate.

Do not make it required in the branch ruleset until it has completed successfully on a PR. After it has run, look for the check named `SonarQube Cloud analysis` and select that exact check in your branch ruleset.

## D. Quality Gate and test coverage

A Sonar run can pass the build while the quality gate fails. Fix the issues reported in SonarQube Cloud instead of disabling the gate. If the current project has no automated test project, coverage will not reflect meaningful test coverage. Add tests and coverage reports as a separate task before imposing a numeric coverage threshold.

## E. Troubleshooting

- **Missing token:** verify `SONAR_TOKEN` exists as a repository Actions secret and isn't accidentally created as a variable.
- **Project not found / unauthorized:** verify organization and project keys exactly match SonarQube Cloud and that the token can analyze the project.
- **No PR decoration:** verify the GitHub repository binding/integration and the SonarQube Cloud plan/configuration support the desired PR feature.
- **No check on PR:** verify the workflow is in the base repository's default branch as required for the event/configuration, then confirm the PR targets `main` or `master` as configured in the YAML.
- **Scanner has missing blame/history warnings:** the supplied workflow uses `fetch-depth: 0` to check out complete Git history.

Official reference: https://docs.sonarsource.com/sonarqube-cloud/analyzing-source-code/ci-based-analysis/github-actions-for-sonarcloud
