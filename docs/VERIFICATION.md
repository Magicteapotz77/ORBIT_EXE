# Frontend verification — 30 November 2026

## SCR01–SCR16 final delivery

| Check | Result | Evidence |
| --- | --- | --- |
| Installed dependencies | PASS | `npm ls --depth=0`; Node 24.16.0, Prisma 5.22.0, and both local fonts installed |
| Build | PASS | `npm run build`; Prisma client, source syntax and frontend assets verified |
| Unit and startup | 7/7 PASS | `npm test` |
| HTTP/MySQL integration | 12/12 PASS | `npm run test:integration`; 11 scenarios and their parent |
| Account browser flows | 6/6 PASS | `npm run test:browser`; 5 flows and their parent |
| Frontend browser flows | 27/27 PASS | `npm run test:frontend`; 17 variant checks, 9 workflow checks and their parent |
| Mockup audit | PASS | `npm run audit:mockups`; 18 directories and 35 files, including the shared design reference |
| Browser layout and console | PASS | All 17 variants at 1440×1000 and 390×844, with zero unexpected page or console errors |
| Isolated test MySQL | PASS | Reopened the existing MySQL 8.0.46 instance at 127.0.0.1:33317. Both baseline and account-access migrations were already applied to `orbit_auth_test`. |
| Configured application MySQL | BLOCKED | A connection-only probe to loopback port 3306 returned Prisma `P1000`. No approved business types were configured. |
| Production acceptance | NOT TESTED | Database rollout, legacy ownership mapping and deployed verification remain pending. |

The browser rerun verified checkout completion after a committed sale, network failure and reload recovery, the pending lock after dialog dismissal and navigation, and rejection of a malformed HTTP 200 receipt. The integration suite verified store isolation and server-side field filtering for STAFF. Tests that require child processes were rerun with permission after the sandbox returned `spawn EPERM`.

The current run reused the saved full-screen evidence and recaptured the updated POS images using `ORBIT_QA_SCREENSHOT_PREFIX=SCR04-`. This setting filters screenshot filenames only. Route checks and assertions still execute for all variants. See [Screen Coverage](SCREEN_COVERAGE.md) for the artifact paths. The three database-dependent suites used only the isolated test instance.

## SCR01–SCR03 baseline verification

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

The baseline browser flows covered required fields, email/confirmation errors, password visibility, registration redirect, busy submission, failed login, OWNER navigation, session restore, authenticated redirects, dashboard failure/retry, STAFF navigation and forced-route denial, 390px layout overflow checks, mobile drawer, logout and browser-back protection.

Tests use uniquely named fixtures in a dedicated disposable test database. No application data was changed or automatically assigned. Browser screenshots and the local MySQL data directory remain ignored under `test-results/`; neither belongs in Git. Initial sandbox `spawn EPERM` failures were retried with permission; the passing results above are from the actual completed reruns.

Release configuration remains pending: approved business-type list, valid application DB connection, reviewed schema rollout and explicit ownership mapping for legacy rows. Staff provisioning and staff sales-history row scope remain RDS decisions.
