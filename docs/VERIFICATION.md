# Recovery and verification — 30 November 2026

## Acceptance rerun — 10 December 2026

This is the current SCR01–SCR03 and SCR11–SCR16 acceptance attempt. It supersedes neither the historical recovery results below nor the user's local data. The checkout was on `feature/finance-config-reference`; before this attempt there were no staged files and no commits ahead of `origin/main`. No commit was created because the required database-backed suites did not run, and no push was performed.

| Command | Actual result | Notes |
| --- | --- | --- |
| `npm run build` | PASS | Prisma Client 5.22.0 generated; source syntax and frontend assets validated. |
| `npm test` | PASS, 10/10 | Unit, route, and startup tests. |
| `npm run test:integration` | BLOCKED, exit 1 | `tests/helpers.js` stopped at its guard: `TEST_DATABASE_URL` must be a loopback MySQL database ending `_test`. No integration case or migration was run. |
| `npm run test:browser` | BLOCKED, exit 1 | Same DB guard stopped the suite before Chromium launch. Chrome availability/browser flows were not verified in this rerun. |
| `npm run test:frontend` | BLOCKED, exit 1 | Same DB guard stopped the suite before Chromium launch. No screenshots, layout checks, or console checks were produced in this rerun. |

The `.env` file and `TEST_DATABASE_URL` were absent in this checkout/session. No connection value was printed, no DB was contacted by these three test commands, and no user data was changed. Use [QA Fixture](QA_FIXTURE.md) for loopback/suffix-guarded PowerShell commands; migrations and the manual fixture are separated between `DATABASE_URL` (`_dev`/`_development`) and `TEST_DATABASE_URL` (`_test`).

The uncommitted SCR11–SCR16 implementation and related migrations/tests/docs remain in the working tree. A repeatable tagged QA fixture now covers two owners, STAFF A, an unassigned user, a shared reference article, a split-batch PAID sale, VOID, another store, the exclusive period boundary, and expenses in both stores. It was not executed because neither eligible database URL was available.

| Decision / temporary assumption | Current treatment |
| --- | --- |
| DEC06 — STAFF credential provisioning | Still pending. SCR15 only links an existing User; it does not create credentials or send invitations. |
| DEC07 — shared reference article governance | Still pending. SCR16 is read-only and displays stored source/date metadata; it does not publish or review content. |
| DEC08 — decimal rounding | Still pending. SCR13 preserves the three fractional digits from `Decimal(12,3)` allocation snapshots and does not round individual lines. |
| Expense sign | Temporary RDS assumption: `amountVnd` is non-negative, with zero allowed. Approval is pending. |
| Warning-day sign | Temporary assumption: `expiryWarningDays` is non-negative, preserves null versus zero, and has no invented business cap beyond the Int32 storage range. Approval is pending. |

The prescribed commit is gated on all five commands passing. Since integration, browser, and frontend suites remain blocked, no author check/staging/commit step was run for this prompt.

## Recovery verification

The recovery baseline is `56c61d944526756702e73966ff316e634663e4db`. Merge commit `db5f52a` has the same tree as the baseline. Remote `eeee672` retained only the environment example and Git ignore rules. The recovery integrates that history and restores the application paths with the changes listed below.

| Check | Result | Evidence |
| --- | --- | --- |
| Dependency installation | PASS | `npm ci` from the lockfile in a temporary copy. Prisma client generated, 80 packages installed, npm audit reported zero vulnerabilities. |
| Build and generated assets | PASS | `npm run build` generated the Prisma client and local font assets and validated source syntax. |
| Unit and startup | 7/7 PASS | `npm test`, including HTTP 404 for the retired page and removal of its inline-script CSP exception. |
| HTTP/MySQL integration | 12/12 PASS | `npm run test:integration`, including atomic registration, session lifecycle, store isolation, STAFF cost and finance filtering, and existing retail transactions. |
| Account browser flows | 6/6 PASS | `npm run test:browser` in installed Chrome. |
| Frontend browser flows | 27/27 PASS | `npm run test:frontend`. All 17 variants at 1440×1000 and 390×844, real retail workflows, and POS safeguards for ambiguous or repeated checkout submissions. |
| Mockup audit | PASS | `npm run audit:mockups` inventoried 18 directories and 35 files. |
| Local development smoke check | PASS | Both migrations applied to fresh `orbit_recovery_dev` on MySQL 8.0.46 at `127.0.0.1:33317`. The dedicated account connected. The application and generated font stylesheet returned HTTP 200 and auth config returned `DEV_ONLY`. |
| Original MySQL connection | BLOCKED | A connection-only check against the preserved `.env` on port 3306 returned Prisma `P1000`. |
| Production acceptance | NOT TESTED | Approved business types, deployment credentials and configuration, reviewed legacy ownership mapping, and deployed verification remain pending. |

Database-dependent suites used the separate migrated `orbit_auth_test` schema on loopback port 33317. The browser suites reran their assertions without replacing the existing screenshots. On the recovery machine, `node --env-file=.env.orbit-dev src/server.js` starts the isolated development configuration at `http://localhost:3000`. The original `.env` remains in place.

## Cleanup report

| Removed or excluded | Why | Replacement and evidence |
| --- | --- | --- |
| `public/legacy.html` and its Express route/CSP exception | The old inline retail UI duplicated the operational screens and its checkout could submit again while a request was pending. | SCR04–SCR10 cover the existing POS, history, catalog, stock, and customer workflows. The HTTP and browser suites verified retained transactions, and the startup test checks that the route is retired. |
| `scripts/db-inspect.js` | Ad hoc table-count script with no package script, import, runtime reference, test caller, or documented dependency. | Use `npx prisma migrate status` for migration status and read-only MySQL inspection for legacy inventory. Migrations and checks ran without the script. |
| Historical `.env` and tracked `node_modules/` | Local configuration, generated engines, and installed packages belong outside the Git tree. | `.env.example` uses placeholders and `npm ci` resolved the committed lockfile. Generated fonts and QA artifacts remain ignored. |
| Historical `npm run dev` alias and `prisma db push` in `build` | The alias duplicated startup. Coupling schema writes to the build made the database target implicit. These changes were already present at the baseline and are preserved in recovery. | Use `npm start` for startup and `npm run db:deploy` for explicit migrations. Both the standalone build and migration commands passed. |

The audit retained the package dependencies, migration chain, asset generation, mockup audit, and test commands. The historical `.env` still exists in Git history. Review whether its connection details remain usable and rotate any real credentials that were exposed.

## Historical SCR01–SCR16 delivery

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

## Historical SCR01–SCR03 baseline verification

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
