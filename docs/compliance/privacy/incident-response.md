# Incident response and breach notification

## Roles (👤 name people before launch)

- **Incident lead:** coordinates, keeps the timeline, decides severity.
- **Technical lead:** contains and fixes.
- **Privacy lead:** assesses personal-data impact, handles notifications.

## Severity

| Level | Examples | Response |
| --- | --- | --- |
| SEV1 | confirmed personal-data breach, leaked secrets with access, cross-tenant data exposure | immediately, all hands |
| SEV2 | suspected breach, exploitable vulnerability without evidence of use, AI provider leak report | same day |
| SEV3 | minor misconfiguration, failed attack | next working day |

## Steps

1. **Contain:** revoke sessions (`Session` delete), rotate secrets (`docs/operations/secrets.md`), revoke the GitHub App
   key, switch AI off with the kill switch, take affected routes down.
2. **Preserve evidence:** audit log (append-only), logs by correlation id, job records. Don't delete anything.
3. **Assess:** what data, whose, how many people, since when, likely consequences.
4. **Notify:**
   - Supervisory authority within **72 hours** of becoming aware, unless the breach is unlikely to result in a risk to
     people (GDPR art. 33). Record the reasoning either way.
   - Affected people without undue delay when the risk is high (art. 34), in plain language: what happened, what data,
     what we did, what they can do, and a contact.
   - Processors' and controllers' contractual notices as agreed (👤 list per DPA).
   - Under other regimes that apply to the deployment (👤 e.g. Sierra Leone, Kenya, Nigeria data protection laws).
5. **Fix and review:** root cause, tests that would have caught it, threat model update, a written post-incident review
   within two weeks.

## Records

Keep a breach register (date, facts, effects, actions, notification decisions) even for breaches that aren't notified.

## Contacts

Security reports: `SECURITY.md`. Privacy: 👤 `privacy@` mailbox (decision D-07).
