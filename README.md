# ORBIT Retail

Express 4, Prisma 5/MySQL, and native HTML/CSS/JavaScript. Requires Node 24+.

SCR01 registration, SCR02 sign-in/logout, and SCR03 OWNER/STAFF dashboards provide account access. SCR04–SCR16 provide screen layouts, with existing retail APIs connected where available. Authenticated OWNER users can also open the original retail interface at `/legacy.html`.

## Local setup

1. Run `npm ci` with Node 24+ and a MySQL server available.
2. Copy `.env.example` to `.env` and configure `DATABASE_URL` and the approved `ORBIT_BUSINESS_TYPES` JSON array. Registration stays unavailable until choices are configured.
3. For a **fresh** database, run `npm run db:deploy`. For an existing database, follow the baseline and legacy-data instructions in [Account Access](docs/ACCOUNT_ACCESS.md) first.
4. Run `npm run build`, then `npm start`; open `http://localhost:3000`.

Build does not change the database. Production requires `NODE_ENV=production`, HTTPS, and an exact HTTPS `APP_ORIGIN`. No secrets or dependency directories belong in Git.

## Checks

`npm test` checks password handling, validation, navigation, startup and shared UI. Set `TEST_DATABASE_URL` to a migrated dedicated loopback database ending `_test`, then run `npm run test:integration`, `npm run test:browser` and `npm run test:frontend`. The browser suites require installed Chrome. The suites create unique test fixtures and retain existing data. Screenshots stay under ignored `test-results/`.

See [Account Access and Store Setup](docs/ACCOUNT_ACCESS.md) for authentication and migrations, [Frontend Architecture](docs/FRONTEND_ARCHITECTURE.md) for team integration, [Screen Coverage](docs/SCREEN_COVERAGE.md) for the 17 variants, and [Verification](docs/VERIFICATION.md) for actual test results.
