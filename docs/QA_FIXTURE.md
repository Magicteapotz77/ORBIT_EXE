# SCR01–SCR16 local QA fixture

`scripts/create-qa-fixture.js` creates isolated QA accounts and data for SCR11–SCR16. It reuses the URL guards in `tests/helpers.js`. The development target accepts only loopback databases ending in `_dev` or `_development`; the test target calls `testDb()` and therefore accepts only loopback `TEST_DATABASE_URL` values ending in `_test`. The script refuses production, never prints a connection string or password, never updates an existing user, and uses a unique fixture tag. Re-running a complete tag reports the existing fixture without changing it; a partial collision stops without writing.

The fixture creates OWNER A, OWNER B, STAFF A, an unassigned user, and one shared reference article. Store A has one PAID 300,000 VND sale allocated as 2 × 40,000 and 1 × 50,000, one VOID, and two expenses of 20,000 and 30,000 VND. Store B has a separate PAID sale and expense. Store A also has a PAID sale exactly at the exclusive period end. Both stores and article are separate from pre-existing records. The article content is explicitly neutral QA text, not tax guidance.

## Prepare a development fixture

Run in PowerShell from the repository root. `.env` must point to a dedicated loopback `_dev` or `_development` database with migrations applied. The guard checks host and database suffix without displaying the URL.

```powershell
$env:ORBIT_QA_FIXTURE_TARGET = 'dev'
$env:ORBIT_QA_FIXTURE_TAG = 'acceptance-20261210'
$env:ORBIT_QA_FIXTURE_PASSWORD = 'replace-with-a-local-only-QA-password'
node --env-file-if-exists=.env -e "try { const u = new URL(process.env.DATABASE_URL); const n = decodeURIComponent(u.pathname.slice(1)); if (!['127.0.0.1','localhost','[::1]'].includes(u.hostname) || !/(?:^|_)(?:dev|development)$/i.test(n)) process.exitCode = 1; } catch { process.exitCode = 1; }"
if ($LASTEXITCODE -ne 0) { throw 'Refusing to migrate: DATABASE_URL is not a loopback _dev/_development database.' }
npm run db:deploy
node --env-file-if-exists=.env .\scripts\create-qa-fixture.js
$env:PORT = '3000'
npm start
```

Open `http://localhost:3000/#login` in the browser. The fixture script prints four emails. All use the local-only password supplied in `ORBIT_QA_FIXTURE_PASSWORD`; the password itself is never printed. To launch the browser from another PowerShell window, run `Start-Process 'http://localhost:3000/#login'`.

## Exercise the period and roles

Use `2026-12-01` for both date controls on SCR11, SCR12, and SCR13. The expected values are Revenue 300,000, COGS 130,000.000, Expenses 50,000, and estimated profit 120,000. The lower boundary is `2026-11-30 17:00:00 UTC` and is included; `2026-12-01 17:00:00 UTC` is excluded. On SCR12, edit the 20,000 VND fixture expense to 25,000, reload, and confirm the total becomes 55,000 and SCR13 profit becomes 115,000.000.

Use separate browser profiles for OWNER A, OWNER B, and STAFF A. Check that Store A changes do not affect Store B, both owners can read the same shared article, STAFF receives no access to owner finance/settings/staff/reference APIs, and the unassigned account can be linked from SCR15. For session revocation, keep STAFF A signed in in a second profile, deactivate and reactivate that membership from OWNER A, then confirm the original cookie remains invalid until STAFF A signs in again.

## Prepare and run against the test database

This path explicitly changes the current PowerShell process's `DATABASE_URL` to the already configured test URL for migrations, fixture creation, and checks. It verifies loopback and the `_test` suffix first, then restores the prior process value.

```powershell
if (-not $env:TEST_DATABASE_URL) { throw 'Set TEST_DATABASE_URL to a dedicated loopback MySQL database ending in _test.' }
$testUri = [uri]$env:TEST_DATABASE_URL
$testName = $testUri.AbsolutePath.TrimStart('/')
if ($testUri.Host -notin @('127.0.0.1','localhost','[::1]') -or $testName -notmatch '_test$') { throw 'Refusing: TEST_DATABASE_URL must be loopback and end in _test.' }
$hadDatabaseUrl = Test-Path Env:DATABASE_URL
$oldDatabaseUrl = $env:DATABASE_URL
try {
  $env:DATABASE_URL = $env:TEST_DATABASE_URL
  $env:ORBIT_QA_FIXTURE_TARGET = 'test'
  $env:ORBIT_QA_FIXTURE_TAG = 'acceptance-20261210'
  $env:ORBIT_QA_FIXTURE_PASSWORD = 'replace-with-a-local-only-QA-password'
  npx prisma migrate deploy
  node --env-file-if-exists=.env .\scripts\create-qa-fixture.js
  npm run build
  npm test
  npm run test:integration
  npm run test:browser
  npm run test:frontend
} finally {
  if ($hadDatabaseUrl) { $env:DATABASE_URL = $oldDatabaseUrl }
  else { Remove-Item Env:DATABASE_URL -ErrorAction SilentlyContinue }
}
```

The test runner reads `TEST_DATABASE_URL` directly and has the same loopback/`_test` guard. `npm start` normally uses `DATABASE_URL`; to open the app against the test database on port 3001, set `$env:DATABASE_URL = $env:TEST_DATABASE_URL`, `$env:PORT = '3001'`, then run `npm start` in its own PowerShell window. Restore the saved `DATABASE_URL` after stopping the app. Never point either command at an application or production database.
