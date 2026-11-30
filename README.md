# ORBIT Retail

Express 4, Prisma 5/MySQL, and native HTML/CSS/JavaScript. Requires Node 24+.

SCR01 registration, SCR02 sign-in/logout, and SCR03 OWNER/STAFF dashboards extend the existing retail application. SCR04–SCR16 are navigation boundaries only; the original retail interface is retained at `/legacy.html` for authenticated OWNER access.

## Local setup

1. Run `npm install`.
2. Copy `.env.example` to `.env` and configure `DATABASE_URL` and the approved `ORBIT_BUSINESS_TYPES` JSON array. Registration stays unavailable until choices are configured.
3. For a **fresh** database, run `npm run db:deploy`. For an existing database, follow the baseline and legacy-data instructions in [Account Access](docs/ACCOUNT_ACCESS.md) first.
4. Run `npm run build`, then `npm start`; open `http://localhost:3000`.

Build does not change the database. Production requires `NODE_ENV=production`, HTTPS, and an exact HTTPS `APP_ORIGIN`. No secrets or dependency directories belong in Git.

## Checks

`npm test` runs password, validation, navigation, and backend startup checks. Set `TEST_DATABASE_URL` to a migrated dedicated loopback database ending `_test`, then run `npm run test:integration` and `npm run test:browser` (installed Chrome required). These tests create unique fixtures without resetting data. Browser screenshots stay in ignored `test-results/screens`.

See [Account Access and Store Setup](docs/ACCOUNT_ACCESS.md) for the API contract, architecture, security choices, migrations, integration boundaries, and unresolved RDS policies.
