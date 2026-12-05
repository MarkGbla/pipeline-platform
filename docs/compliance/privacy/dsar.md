# Data-subject requests

| Right | How people use it | What happens |
| --- | --- | --- |
| Access and portability | Account → Your data → **Download all my data** | Immediate JSON bundle of everything held about them, without secrets (OAuth tokens, TOTP secret, session tokens). Audited (`user.data_exported`). |
| Correction | Account → Your data → request a correction, saying what should change | Request with a one-month due date in the admin privacy queue. Most fields can also be edited directly. |
| Objection | Same form, choosing objection | Admin reviews the processing and answers with a resolution. |
| Deletion | Account → Delete account, with confirmation | Account marked pending deletion; admin completes it (anonymization, see processing-register.md) or declines with a reason. |

- **Identity check:** requests can only be made from a signed-in session of the account itself (`verifiedVia =
  session`). Requests by email to the privacy contact must be confirmed from the account, or by a reply from the
  account's verified email address before acting (👤 procedure for the mailbox).
- **SLA:** one month from receipt (`dueAt`), extendable by two months for complex requests with notice to the person.
  The admin queue (Admin → Privacy, step-up required) sorts by due date and marks overdue requests.
- **Handling:** a stepped-up admin starts, completes or declines each request with a written resolution (at least 10
  characters), recorded in `DataRequest.resolution` and the audit log.
- **Tests:** `packages/domain/test/privacy.test.ts` covers the bundle (no secrets), due dates, one open request per type,
  the sole-owner block and anonymization.
