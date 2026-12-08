# ORBIT Retail

Express 4, Prisma 5/MySQL, and native HTML/CSS/JavaScript. Requires Node 24+.

SCR01 registration, SCR02 sign-in/logout, and SCR03 OWNER/STAFF dashboards provide account access. SCR04–SCR10 provide Retail Operations: product/category catalog, customer records, stock receipt, stock review, stock adjustments, POS checkout and sales history. Product variants are supported for SKU/size/color-specific prices, receiving batches, inventory and POS checkout. Product expiry/HSD fields, alerts and FEFO rules are excluded; sales allocate FIFO stock and preserve historical unit-cost snapshots.

## Local setup

1. Install Node.js 24+ and MySQL. Run `npm ci` from the repository root.
2. Create a dedicated empty development schema, for example `orbit_dev`, and give a dedicated MySQL user privileges on that schema. Copy `.env.example` to `.env`. Set `DATABASE_URL` to the development user's connection string and percent-encode special characters in the username or password. A Prisma `P1000` indicates rejected MySQL credentials. Check the account, host and port against your intended MySQL instance before running migrations.
3. Set `ORBIT_BUSINESS_TYPES` to the team's approved JSON array. For local development only, use `ORBIT_BUSINESS_TYPES=[{"code":"DEV_ONLY","label":"Development only"}]` in the ignored environment file. An empty list disables registration.
4. Run `npm run db:deploy` against the fresh development schema. For an existing database, follow the baseline and ownership review in [Account Access](docs/ACCOUNT_ACCESS.md) first.
5. Run `npm run build`, then `npm start`. The `202612070001_product_variants` migration adds variant-level stock and sale references; `npm run db:deploy` applies it to an existing installation. Retail Operations also exposes the stock-movement ledger and OWNER-only customer purchase history without adding new database tables. Open [http://localhost:3000](http://localhost:3000). If you change the port, update `APP_ORIGIN` to match the browser origin.

Build does not change the database. Production requires `NODE_ENV=production`, HTTPS, and an exact HTTPS `APP_ORIGIN`. No secrets or dependency directories belong in Git.

## Checks

`npm test` checks password handling, validation, navigation, startup and shared UI. Create a dedicated loopback database ending `_test` and apply the migrations by setting `DATABASE_URL` to that test database for the migration command only. Set `TEST_DATABASE_URL` to its connection string and run `npm run test:integration`, `npm run test:browser` and `npm run test:frontend`. The browser suites require installed Chrome. The suites create unique test fixtures and retain existing data. Screenshots stay under ignored `test-results/`. Use `npm run audit:mockups` with the shared `../MockupDesign` folder or pass its location with `npm run audit:mockups -- <path>`.

## Team workflow

Branch from current `main`, use separate development and test schemas, and open a pull request for review. Extend a screen through its registered module and service adapter. Keep role and store authorization on the server and document any integration that still requires an RDS decision. Run the build and the checks for your changes before requesting review.

See [Account Access and Store Setup](docs/ACCOUNT_ACCESS.md) for authentication and migrations, [Frontend Architecture](docs/FRONTEND_ARCHITECTURE.md) for team integration, [Screen Coverage](docs/SCREEN_COVERAGE.md) for all 17 variants, and [Verification](docs/VERIFICATION.md) for recovery checks and the cleanup report.
