# Account Access and Store Setup

## Sources and inspected baseline

Implemented against `D:\Study\FPT-KY7\EXE101\RDS.docx`, Section II.1 (version 1.1, 20 October 2026), including the screen authorization matrix, and the HTML/PNG pairs under `Code/MockupDesign/scr01_*`, `scr02_*`, `scr03_t_ng_quan_owner`, and `scr03_t_ng_quan_staff`.

The original clean `main` matched fetched `origin/main`. First-party source consisted of Express `src/server.js`, Prisma/MySQL `prisma/schema.prisma`, and one inline HTML/JS/CSS retail page. There was no React/Vite app, account model, store model, membership model, session storage, authentication API or tenant boundary. The existing category, product, customer, receipt, adjustment and FIFO sale endpoints remain, with authentication, authorization, trusted actors and store filtering added. FIFO/cost snapshot behavior was preserved; FEFO changes are outside this module.

The frontend remains native HTML/CSS/ES modules. No unrelated boilerplate or SCR04–SCR16 screen implementations were introduced. `public/legacy.html` retains the original retail UI for authenticated OWNER compatibility, with the required request header and a dashboard link. Its inline-handler CSP exception applies only to that legacy page. The new screens use the stricter CSP.

## Routes and component boundaries

| Route | Screen | Behavior |
| --- | --- | --- |
| `/#register` | SCR01 | Required owner email/password, password confirmation, store name, configured business type; successful registration opens login |
| `/#login` | SCR02 | Generic credential failure, password visibility, busy/error states |
| `/#dashboard` | SCR03 | Session restore, OWNER/STAFF variants and role-filtered data/navigation |
| `/#SCR04` through `/#SCR16` | Integration boundaries only | Authorized destinations show an unavailable message; unauthorized destinations show access denied |

`public/access/api.js` owns same-origin requests, `components.js` owns reusable fields/validation/escaping, `routes.js` owns navigation permissions, `app.js` owns screens/session UI, and `styles.css` owns responsive styling. Teammates can replace the destination boundary in `navigate()` with module entry points. Every future API still needs its own server authorization and store scope.

The mockups' navy sidebar, light blue surfaces, white cards, split registration form, centered login and distinct staff banner are retained. Extra mockup fields, multi-branch options, sample accounts, sample revenue, claimed SLAs, password-strength rules, legal claims and shift/expiry figures are not adopted as requirements. Current summaries count active products, in-stock batches and customers; OWNER additionally gets all-time PAID revenue and recent sales. Costs, profit, expenses, expiry warnings and shift summaries remain unavailable until their modules provide approved sources.

## API contract

All API responses set `Cache-Control: no-store`. All mutations require `X-Orbit-Request: 1` and JSON bodies. If an Origin header is present it must equal `APP_ORIGIN` (or the local request origin in development). Browser credentials use the same-origin cookie; callers cannot select role, actor or store in a request body.

| Method/path | Input | Success | Failures |
| --- | --- | --- | --- |
| GET `/api/auth/config` | Public | `{businessTypes:[{code,label}],passwordMaxBytes:1024}` | Invalid configuration prevents startup |
| POST `/api/auth/register` | `{email,password,storeName,businessType}` | 201; user, owned store, OWNER membership and settings commit in one transaction; no login session | 400 validation; 409 duplicate email/current authenticated session; 503 missing business-type configuration |
| POST `/api/auth/login` | `{email,password}` | 200 `{user:{id,email},store:{id,name,businessType},role}` and cookie | 401 generic failure including no eligible active membership; 429 throttling |
| GET `/api/auth/me` | Session cookie | Same minimal identity | 401 invalid/expired/inactive session |
| POST `/api/auth/logout` | Optional session cookie | 204, session row removed and cookie cleared; idempotent | Server error keeps UI session so logout can be retried |
| GET `/api/dashboard` | Active membership | `{user,store,role,summary:{products,customers,batches}}`; OWNER also receives `finance:{revenue,paidSales}` and `recentSales` | 401 authentication; generic server error |

Errors use `{error:string}`. Database/stack/credential details are not returned. Service errors intentionally use a generic message.

Preserved retail APIs: GET/POST categories; GET/POST products; PUT products/:id; GET/POST customers; PUT customers/:id; GET/POST batches; POST adjustments; GET/POST sales; GET sales/:id. All now require active membership. STAFF may GET catalog/customer/stock lookup and POST checkout. Owner maintenance writes require OWNER. Batch lookup uses an explicit role-dependent field selection; STAFF never receives acquisition costs. STAFF checkout receives the sale receipt, with selling totals but no cost allocations. Financial dashboard data and sales allocation details are OWNER only. Staff history is denied server-side pending the unresolved RDS row-scope decision; its navigation boundary is retained for later integration.

## Security and configuration choices

- Only RDS roles `OWNER` and `STAFF` exist. OWNER requests additionally verify that the membership user owns the store. Inactive memberships revoke access immediately, including previously issued cookies. Store scope is derived from membership on every request.
- Passwords use Node's asynchronous salted scrypt KDF (64-byte key, default Node scrypt work parameters). No password-strength policy is invented. Nonblank passwords are required and capped at 1024 UTF-8 bytes as a resource bound; email is trimmed/lowercased and capped at 190 characters, store name at 160.
- A 32-byte random opaque session token is stored only in an HttpOnly, SameSite=Strict cookie; the database stores its SHA-256 digest. Cookies are Secure in production. Login rotates an existing token, logout removes the session row, and expiry is checked on every request.
- `SESSION_TTL_HOURS` is a documented technical setting (default 8, positive and at most 8760). It is not an approved RDS login-retention policy. There is no invented remember-me period. Expired session rows can be removed by a deployment maintenance job.
- Auth mutation throttling is 30 attempts per IP per minute per process, with bounded memory. A shared ingress limiter is needed for multi-instance deployment. Express does not trust arbitrary forwarded IP headers.
- Production requires an exact HTTPS `APP_ORIGIN`. Configure TLS at ingress and keep the service private behind it. The new application sets CSP, anti-framing, nosniff and referrer headers.
- The MVP has no approved multiple-membership store-selection flow; login fails closed unless exactly one eligible active membership exists. Staff provisioning remains SCR15/DEC06 and is not exposed by this module. No public endpoint can create STAFF or choose role/store.

`ORBIT_BUSINESS_TYPES` must be JSON containing approved `{code,label}` entries (unique uppercase codes, maximum 60 characters). The RDS explicitly provides no approved enum list. Empty configuration disables registration with a clear UI state; arbitrary values are rejected. `TEST_ONLY` is used solely by tests and is not a production category. Database storage is a configuration-validated logical enum string until the approved list is fixed. `expiryWarningDays` stays nullable rather than inventing an expiry policy; timezone is the RDS value `Asia/Ho_Chi_Minh`.

## Database rollout and legacy data

`npm run build` now generates Prisma and validates source/assets without changing a database. Schema rollout is explicit: `npm run db:deploy`.

For a fresh empty database, both migrations apply normally. For an existing database matching the original eight-table retail schema, back up and inspect it first, then mark the baseline as applied with `npx prisma migrate resolve --applied 202611300001_baseline`, followed by `npm run db:deploy`. Do not mark the baseline on a database whose schema has not been checked. MySQL DDL is not transactionally reversible; review SQL and take a backup before rollout.

The account-access migration adds nullable `storeId` columns to Category, Product, Customer and Sale; batch/movement/allocation ownership follows their parent relations. It replaces global category-name and SKU uniqueness with store-scoped uniqueness. Existing rows remain intact with NULL store IDs and are deliberately invisible to authenticated store APIs. No existing data is automatically assigned to a newly registered owner. An explicit, reviewed legacy ownership mapping must assign categories, products, customers and sales consistently before those records can be used; never guess their owner. No rollout or legacy mapping was performed on the configured application database because its credentials fail authentication.

The original repository tracked `.env` and `node_modules`. They are removed from Git tracking while local files remain. The environment template contains no credentials. Rotate any credentials previously committed; removing the current file does not remove Git history.

## Verification and limitations

Run `npm install`, `npm run build`, and `npm test`. For real MySQL and Chrome tests, migrate a dedicated loopback database ending `_test`, set `TEST_DATABASE_URL` to it, then run `npm run test:integration` and `npm run test:browser`. Tests refuse application/non-loopback database targets. They create uniquely named fixtures and do not reset or clean a database. Chrome must be installed; browser tests use Playwright's `chrome` channel. Screenshots are written only to ignored `test-results/screens`.

Verified on 30 November 2026 with Node 24.16, Prisma 5.22, isolated MySQL 8.0.46 bound to 127.0.0.1:33317, and installed headless Chrome. Migrations applied to `orbit_auth_test`; no application data was modified. Unit/navigation tests, HTTP/MySQL integration tests and browser flows are maintained in `tests/`. Browser screenshots were visually inspected at desktop and mobile sizes. `postman status` was attempted but this installed CLI does not support it; no Postman workspace or cloud publication was needed.

Release dependencies still requiring project input: valid application MySQL credentials, reviewed application database rollout/legacy ownership mapping, approved business-type choices, and later SCR04–SCR16 module integration. Staff credential provisioning and sales-history row scope remain undecided in the RDS. The isolated tests establish local behavior, not deployed production acceptance.
