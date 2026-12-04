# Security policy

## Reporting a vulnerability

Please **do not** open a public issue, discussion or pull request for a security problem.

Report it privately through GitHub: **Security → Report a vulnerability** on this repository
(<https://github.com/saidubundukamara/pipeline-platform/security/advisories/new>). If you cannot use GitHub, email
the security contact in [GOVERNANCE.md](GOVERNANCE.md#contacts).

Include what you found, how to reproduce it, and the impact you expect. Proofs of concept are welcome; please do not
access other people's data, degrade the service, or use social engineering.

## What to expect

| Step | Target |
| --- | --- |
| Acknowledge the report | 3 working days |
| Initial assessment and severity | 10 working days |
| Fix or mitigation for critical/high issues | 30 days, sooner when actively exploited |
| Public advisory | after a fix is available, coordinated with you |

We credit reporters in the advisory unless you ask us not to. We do not run a paid bounty programme.

## Scope

In scope: this repository's code, its default configuration, and deployments operated by the maintainers.
Out of scope: third-party services Pipeline integrates with (report to them), self-hosted deployments we do not
operate (we will still fix code-level issues), and findings that need a compromised device or an already-privileged
account without further escalation.

## Supported versions

Pipeline is pre-1.0. Only the latest `main` receives security fixes.

## How we keep it secure

Secret scanning (gitleaks), dependency audit (pnpm audit, OSV), CodeQL and an SBOM run on every pull request
(`.github/workflows/security.yml`). Worker images are signed with cosign. See
[`docs/architecture/threat-model.md`](docs/architecture/threat-model.md) and
[`docs/operations/secrets.md`](docs/operations/secrets.md).
