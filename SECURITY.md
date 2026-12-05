# Security and privacy

This is a prototype. It has automated tests for the main protections but no independent security audit.

## What is in place
| Risk | Handling |
|---|---|
| Stolen passwords | scrypt with a random salt per user; 10 character minimum |
| Stolen sessions | Random token in an HttpOnly, SameSite=Strict cookie (Secure in production); only its hash is stored; 7 day expiry; revoked on logout and password change |
| Cross-site request forgery | SameSite cookie, required custom header, Origin check in production |
| Script injection | React escapes output; Content Security Policy via Helmet; no third-party scripts or fonts |
| SQL injection | Parameterised queries |
| Bad or extra input | Strict server-side schemas; 16 KB request limit |
| Editing other people's data | Ownership checked on the server for listings and conversations |
| Password guessing, spam | Rate limits on sign-up, login, requests, reports and writes |
| Exposed contact details | Email never public; phone numbers, emails and links rejected in public text and first notes |
| Exposed location | Only a locality from a fixed list; no address field; no device GPS |
| Unwanted contact | Chat only after acceptance; blocking works both ways |
| False trust | No verified badges; pages say identity is not checked |

## Known limits and how to handle them
1. **No email confirmation or password reset.** Add a transactional email service, single-use expiring tokens (stored hashed), and require a confirmed email before posting.
2. **Sign-up reveals whether an email is registered** (it fails for existing ones). Fix with email confirmation: always answer "check your inbox".
3. **Fake accounts can abuse reports.** Three accounts can hide any listing. Review reports daily; later, weigh reports by account age and confirmed email.
4. **Banning deletes the account but the email can register again,** and a deleted reporter's reports disappear. Add a suspended state, a hashed-email deny list and a moderation log.
5. **Contact filtering can be bypassed** (numbers written in words) and may reject long number strings. Treat it as a speed bump and rely on reporting.
6. **Text can still reveal an address.** People may type a building name. Warn, moderate, and allow reporting.
7. **Messages are not end-to-end encrypted,** and the database is not encrypted at rest. Use an encrypted disk or managed database, restrict operator access, and encrypt backups.
8. **Rate limits live in memory.** With more than one server use a shared store such as Redis, add per-account login throttling, and consider a CAPTCHA after repeated failures.
9. **No multi-factor login.** Add passkeys or TOTP.
10. **18+ is self-declared.**
11. **Locality plus profile details can narrow down a person.** Search visibility is off by default; keep it so.

## Before going live
- [ ] HTTPS only; `NODE_ENV=production`, correct `APP_ORIGIN`; set `TRUST_PROXY` only behind a proxy you control
- [ ] Run as a non-root user; keep the database outside the web folder
- [ ] Encrypted, tested backups; decide how long deleted data stays in them
- [ ] Run `npm audit` and update dependencies regularly
- [ ] Error and security-event monitoring without logging passwords, cookies or message text
- [ ] Publish a privacy policy, terms and a grievance contact; get legal advice on India's Digital Personal Data Protection Act and IT Rules
- [ ] Name a person who reviews reports, with response times
- [ ] Independent security test

## If something goes wrong
1. Contain: take the service offline or disable the affected route. Log everyone out with `DELETE FROM sessions;`.
2. Preserve logs and a copy of the database.
3. Rotate any hosting and service credentials, patch, and test.
4. Tell affected users plainly, and report to CERT-In and the relevant data protection authority within the legal deadlines.

## If you add verification
Keep it optional. Start with email or phone confirmation and label exactly that ("Email confirmed on <date>"), never just "Verified".
Do not collect or store government ID. State what is collected, why, who processes it and when it is deleted.

## Fair housing
There are no filters for religion, caste or ethnicity, by design. A household gender preference exists because shared living commonly needs it; check local rules and your policy before launch.
