# SCR01–SCR03 verification — 30 November 2026

| Check | Result | Evidence / limits |
| --- | --- | --- |
| Initial Git state | PASS | Clean `main`; fetched origin/main matched (0 ahead, 0 behind) |
| Dependency installation | PASS | `npm install`; audit reported 0 vulnerabilities |
| Database migrations | PASS, isolated database | Baseline and account-access migrations applied to loopback MySQL 8.0.46, `orbit_auth_test` on port 33317 |
| Build | PASS | `npm run build`: Prisma generated; frontend/server syntax and assets checked; build does not mutate a database |
| Unit, route and startup tests | PASS | `npm test`: 5 tests, including actual server process startup and frontend/config HTTP smoke checks |
| HTTP/MySQL integration | PASS | `npm run test:integration`: 11 scenarios plus parent test (12 reported), no skips |
| Browser | PASS | `npm run test:browser`: 5 flows plus parent test (6 reported), installed headless Chrome, no page errors |
| Visual review | PASS for implemented states | Inspected desktop registration/login/OWNER/STAFF screenshots and 390px mobile registration/OWNER/STAFF screenshots; scope differs from mockup sample data as documented |
| Configured application database | BLOCKED | Existing `.env` MySQL credentials rejected; no application migration, seeding or data mapping performed |
| Production deployment | NOT TESTED | No deployment requested or performed |
| Postman setup status | UNSUPPORTED | `postman status` returned `error: unknown command 'status'`; tests use local real HTTP requests |

Integration scenarios cover validation, request origin/header checks, atomic initialization, race-safe email uniqueness, one-store ownership, rollback on store creation failure, generic auth errors, cookie flags, minimal identity, authenticated registration refusal, preserved retail CRUD/receipts/adjustments/FIFO checkout, two-store read/write and foreign-relation isolation, legacy row quarantine, STAFF field filtering and denied maintenance/history access (including HEAD/case variants), inactive membership revocation, logout/replay/expiry, missing business-type configuration, rate limiting and malformed JSON.

Browser flows cover required fields, email/confirmation errors, password visibility, registration redirect, busy submission, failed login, OWNER navigation, session restore, authenticated redirects, dashboard failure/retry, STAFF navigation and forced-route denial, 390px layout overflow checks, mobile drawer, logout and browser-back protection. Unimplemented SCR04–SCR16 routes show integration boundaries only.

Tests use uniquely named fixtures in a dedicated disposable test database. No application data was changed or automatically assigned. Browser screenshots and the local MySQL data directory remain ignored under `test-results/`; neither belongs in Git. Initial sandbox `spawn EPERM` failures were retried with permission; the passing results above are from the actual completed reruns.

Release configuration remains pending: approved business-type list, valid application DB connection, reviewed schema rollout and explicit ownership mapping for legacy rows. Staff provisioning and staff sales-history row scope remain RDS decisions.
