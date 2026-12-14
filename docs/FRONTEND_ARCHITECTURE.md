# ORBIT frontend architecture and team handover

The current implementation uses React and Vite. The sections below document the previous frontend for migration and rollback reference. [Current structure](PROJECT_STRUCTURE.md) · [Migration report](ARCHITECTURE_MIGRATION_REPORT.md)

This extends local commit `18f4e93ecb5ba5311582009243c6412b4e5e3cc6`. The application remains Express + Prisma/MySQL with native browser ES modules, HTML and CSS. No framework migration or backend business requirement was introduced. Existing authentication, role checks, tenant isolation, and retail endpoints are unchanged.

## Sources and audit

The requirements source is the supplied [RDS, SRS(Lok) tab](https://docs.google.com/document/d/1YMxEg-GsBt5V6NFCrtshLIz9-Vw7mo-5Yte9srVyuJo/edit?tab=t.6xz01h51dvh2), read through the connected Google Docs tool. Its role matrix and Section II confirm SCR01–SCR16, the two SCR03 roles, and pending decisions for staff history, provisioning, expiry policy, voids and reporting. The prior local RDS remains useful historical context, while the linked tab was checked for this delivery.

All **18** directories in `../MockupDesign` were recursively read: 17 `code.html` / `screen.png` pairs and `executive_retail_console/DESIGN.md` (35 files). `npm run audit:mockups` reads every byte, fingerprints sources/assets, inventories embedded styles, scripts, functions, handlers, headings, labels, table columns and external asset references. Its detailed output stays in ignored `test-results/mockup-audit.json`. All 17 supplied screen PNGs were inspected and compared with browser captures. Remote image/font/CDN URLs inside HTML are references, not bundled application assets; the app does not depend on them.

`executive_retail_console` contains design-system documentation: colors, Vietnamese typography, spacing, shell geometry and component conventions. It has no independent HTML or screen PNG and is **a common layout/design reference, not an eighteenth SCR variant**. Before this change, SCR04–SCR16 all ended at a generic `route-boundary` placeholder in `app.js`; they were not completed skeletons.

Mockup scripts simulate success, account creation, catalog edits, checkout receipts and printing in browser memory. They are not used as business logic. Unapproved tax figures, loyalty policies, multi-branch claims, cryptographic/SLA claims, bank account details and expiry thresholds are not adopted. Missing product-photo fields use neutral product artwork; no mockup customer/product image is misrepresented as live data. Screens match the reference compositions and design vocabulary rather than their fictional record values.

## Folder structure

```text
public/
  index.html                        HTML entry point
  access/
    app.js                          startup, route lifecycle, cancellation
    routes.js                       role-filtered navigation and route resolution
    registry.js                     independent operational screen module paths
    api.js                          same-origin JSON/cookie request boundary
    components.js                   preserved auth fields and validation
    ui.js                           shared operational controls/tables/modal/state UI
    tokens.css                      Executive Retail Console design tokens
    styles.css                      preserved auth/dashboard/base shell styling
    screens.css                     shared operational primitives and responsive grids
    orbit.svg                       local brand icon
    layouts/
      public-auth.js                shared SCR01/SCR02 layout and preserved form flow
      protected.js                  single sidebar/header/main and mobile drawer
    state/
      auth.js                       server session identity/config and logout
      workspace.js                  current cart/customer/sale selection in memory
    services/
      retail.js                     adapter for existing retail APIs only
    screens/
      scr01-register.js             auth entry point
      scr02-login.js                auth entry point
      scr03-dashboard.js            OWNER/STAFF visual variants and live dashboard
      scr04-pos.js ... scr16-tax-reference.js
  generated/                        ignored build output: local fonts + licenses
scripts/
  build.js                          JS syntax/assets and local font packaging
  audit-mockups.js                   recursive read/fingerprint/source audit
tests/
  auth.test.js, ui.test.js, startup.test.js
  integration.js, browser.js, frontend-browser.js, helpers.js
```

`npm run build` copies the Latin and Vietnamese normal faces (400/500/600/700) of Manrope and Be Vietnam Pro from the locked Fontsource packages into `public/generated`, including licenses. No runtime Google Fonts, Tailwind CDN, remote scripts or remote image dependencies are introduced. Build does not change a database. Run build before starting a fresh checkout. Generated fonts are deployment assets and are intentionally not committed.

## Shared component API

| Source | Exports / responsibilities |
| --- | --- |
| `layouts/protected.js` | `renderProtected(root, identity, content, route, onLogout)`; one role-filtered sidebar, header, current-page indication, logout, mobile backdrop and Escape dismissal |
| `layouts/public-auth.js` | `renderAuth(register, context)`; the original registration/login behavior, validation, password visibility, busy/error feedback |
| `state/auth.js` | `authState.initialize()`, `refresh()`, `logout()`; cookie remains HttpOnly, only minimal identity/config is held in JS |
| `state/workspace.js` | `workspace.cart`, `customerId`, `saleId`, payment preview and `reset()`; cleared on logout/identity change |
| `screen.js` | `resourceScreen(context, {id,title,load,view,bind})`; initial loading, cancellation, stale-response protection, retry/error boundary, focus/caret preservation and success feedback |
| `ui.js` | `button`, `control`, `panel`, `pageHeader`, `metrics`, `badge`, `search`, `filters`, `table`, `paginator`, `bindPagination`, `notice`, `empty`, `unavailable`, `skeletonRows`, `chartFrame` |
| `ui.js` | `openModal(title, html, {drawer,onMount})`; native dialog focus containment, Escape/close/backdrop, title association and return focus; shared modal feedback |
| `ui.js` | `submit(form, operation)` for native validity checks, busy/disabled submit and actual error display; `money`, `qty`, `day`, `date`, `esc` for safe formatting |
| `api.js` | `api(path,{method,body,signal})`; JSON, same-origin cookies, trusted mutation header, malformed-response rejection and protected-request session-expiry event |
| `services/retail.js` | existing products/categories/customers/batches/sales reads and writes; explicit payload allowlists exclude unsupported fields and client-supplied role/store/actor |

UI template arguments containing HTML are **trusted module code**. Escape all untrusted text using `esc` before interpolating. `control`, metrics, notices and badges escape their text; table cells accept trusted markup so their callers must escape backend strings. Do not insert raw article HTML, customer names, error strings or product descriptions directly. Tables scroll inside their own container on narrow viewports; they must not widen the document. Native dialogs have max-height/scroll, and drawers become full-width on mobile.

Use CSS variables from `tokens.css` and existing layout classes from `screens.css`. The mobile breakpoint is 800px; operational split panes collapse at 1250px, with further POS/report adaptations at 1000px and 550px. Tabular figures are enabled on amounts, metrics and tables. Reduced-motion preferences disable transitions/animation. The skip link focuses main without changing the hash route.

## Screen/route/module and permission mapping

The full 17-row mapping, exact mockup folders, visual status, functionality and APIs is in [SCREEN_COVERAGE.md](SCREEN_COVERAGE.md). Routes use hashes; no server-side SPA catch-all or React router is required.

- Public: `#register` / `#SCR01`, `#login` / `#SCR02`.
- Dashboard: `#dashboard` / `#SCR03` uses the authenticated role. `#SCR03-owner` and `#SCR03-staff` select only that user's own permitted variant; cross-role aliases are denied.
- Shared OWNER/STAFF destinations: `#SCR04`, `#SCR05`, `#SCR06`, `#SCR08`, `#SCR10`. Catalog/customer mutation controls appear only for OWNER. Staff history remains a complete visible screen with a real server-denied/unavailable state until row scope is approved.
- OWNER only: `#SCR07`, `#SCR09`, `#SCR11`, `#SCR12`, `#SCR13`, `#SCR14`, `#SCR15`, `#SCR16`.
- `#SCR05/<numeric-id>` opens a permitted sale detail using the actual detail API. Guest deep links resolve to sign-in. Authenticated sign-in/registration links resolve to dashboard.

`routes.js` is the visibility/route policy; backend guards remain the security boundary. The module is not imported until its route is authorized. STAFF requests still receive no `unitCost` in batches and no finance/recent-sale payload in dashboard; STAFF GET sales/detail remains 403. The frontend does not relax that policy or cache OWNER financial payloads for STAFF. No screen accepts a client-selected store scope. Do not replace a server 403 with owner fixtures.

## Existing API integration

All mutations use JSON and `X-Orbit-Request: 1`; cookies use same-origin credentials. Protected calls require active store membership. Errors are `{error:string}`. See [ACCOUNT_ACCESS.md](ACCOUNT_ACCESS.md) for auth/session details.

| Capability | Existing request | Existing response used by UI | Consumers |
| --- | --- | --- | --- |
| Register | POST `/api/auth/register` `{email,password,storeName,businessType}` | 201 `{message}`; no automatic sign-in | SCR01 |
| Session | POST login `{email,password}`; GET me; POST logout | minimal `{user:{id,email},store:{id,name,businessType},role}`; logout 204 | SCR02, layout/auth state |
| Config | GET `/api/auth/config` | `{businessTypes:[{code,label}],passwordMaxBytes}` | auth, SCR14 type display |
| Dashboard | GET `/api/dashboard` | identity + `summary:{products,customers,batches}`; OWNER only `finance:{revenue,paidSales}`, `recentSales` | SCR03 |
| Revenue report | OWNER GET `/api/reports/revenue?from=YYYY-MM-DD&to=YYYY-MM-DD` | `{period:{from,to,timezone:'Asia/Ho_Chi_Minh'},revenue:string,paidSales}`; inclusive calendar dates converted to `[local midnight from, local midnight after to)`, PAID rows for the active store only | SCR11 |
| Profit report | OWNER GET `/api/reports/profit?from=YYYY-MM-DD&to=YYYY-MM-DD` | `{period:{from,to,timezone:'Asia/Ho_Chi_Minh'},revenue:string,cogs:string,expenses:string,estimatedProfit:string,empty:boolean}`; independent aggregates in one MySQL `REPEATABLE READ` transaction; COGS/profit preserve three fractional digits from `Decimal(12,3)` allocation quantities | SCR13 |
| Expenses | OWNER GET `/api/expenses?from=YYYY-MM-DD&to=YYYY-MM-DD&page=1&pageSize=10`; POST `/api/expenses`; PUT `/api/expenses/:id` | Paged `{items,total,page,pageSize,periodTotalVnd}` plus `{id,storeId,category,amountVnd,expenseDate,note,createdAt,updatedAt}`; `amountVnd` and `periodTotalVnd` are decimal integer strings for exact BIGINT transport | SCR12 |
| Staff memberships | OWNER GET `/api/staff`; POST `/api/staff` `{email}`; PATCH `/api/staff/:id` `{isActive}` | List contains only STAFF rows for the owned store. Add links an existing normalized full-email User; no User/password/invitation is created. Membership changes serialize on the User row and allow at most one active membership per User. Deactivation deletes membership sessions in the same transaction. | SCR15 |
| Shared tax reference | OWNER GET `/api/tax-articles`; GET `/api/tax-articles/:id` | List `{items:[{id,title,reviewedOn}]}`; detail `{id,title,content,reviewedOn,sourceUrl}`. Shared `TaxArticle` rows have no store FK; each request still verifies the active OWNER session and its owned store. Nullable metadata stays null, content renders as escaped plain text, and only credential-free absolute HTTP/HTTPS URLs become links. | SCR16 |
| Store settings | OWNER GET/PUT `/api/store/settings` | `{id,name,businessType,timezone,expiryWarningDays}`; the server always scopes to the active owned store; business type changes use `/api/auth/config`; unchanged legacy codes may be preserved; null and zero expiry warning thresholds remain distinct | SCR14 |
| Categories | GET `/api/categories`; POST `{name}` | rows `{id,name,storeId}`; created category | SCR04, SCR06 |
| Products | GET `/api/products`; POST/PUT `/:id` `{sku,name,unit,sellPrice,categoryId,isActive}` | `{id,sku,name,unit,sellPrice,isActive,categoryId,category,stock,...}` | SCR03 staff lookup, SCR04, SCR06, SCR07, SCR09 |
| Customers | GET `/api/customers`; POST/PUT `/:id` `{name,phone}` | `{id,name,phone,createdAt,...}` | SCR04, SCR10 |
| Batches | GET `/api/batches`; POST `{productId,quantity,unitCost}` | `{id,productId,receivedQty,availableQty,receivedAt,product:{name,sku,unit}}`; OWNER additionally `unitCost` | SCR07–SCR09 |
| Adjustment | POST `/api/adjustments` `{batchId,delta,reason}` | committed StockMovement row; balance reloaded from batches | SCR09 |
| Checkout | POST `/api/sales` `{items:[{productId,quantity}],customerId,paymentMethod,discount}` | committed sale `{id,status:'PAID',netTotal,paymentMethod,...}`; client validates success shape | SCR04 |
| Sales | GET `/api/sales` (at most 100 rows); GET `/api/sales/:id` | list with customer; detail with item prices and OWNER allocations/snapshots | SCR05; STAFF policy currently denies reads |

The frontend submits only supported fields. SKU/category uniqueness, stock locks, sale atomicity, actor assignment and store membership remain server responsibilities. Product active state is editable in the product drawer. Category management currently supports list/create only because no update/delete endpoint exists. Names, email uniqueness and existing backend price/quantity validation have not been redefined.

Expense amounts use signed database BIGINT with a temporary non-negative API rule (zero allowed), following the current RDS proposal; category is required free text trimmed to 80 characters. Expense dates are valid `YYYY-MM-DD` calendar dates stored as MySQL DATE. Period totals aggregate the full store-scoped date range, independent of page selection. Audit history, period locking and retention remain open decisions.

### Checkout outcome handling

The payment modal requires explicit manual receipt of CASH/TRANSFER. The checkout remains locked while the request is pending, including after dialog dismissal or route navigation. A success receipt requires a valid confirmed response. Known 4xx failures can be corrected. A network failure, 5xx response or malformed success response leaves the outcome unconfirmed and requires manual reconciliation. A scoped boolean marker in sessionStorage (`orbit-checkout-uncertain-<store>-<user>`) survives a reload. It stores only the unresolved flag. Reconciliation clears the cart for a new sale. Server-side idempotency, automatic reconciliation and bank/QR verification remain integration work.

## Missing backend contracts and per-screen TODOs

These are **required capabilities and proposed JSON shapes for discussion**, except where a current contract is documented above. No requests are issued to fictitious URLs.

| Screens | Required capability / proposed request | Expected response / policy prerequisite |
| --- | --- | --- |
| SCR03/SCR08 | Stock/expiry summary query, filters for status and local period | batches with `expiresOn`, product `hasExpiry`, derived status, approved warning-days policy; threshold for low-stock remains unspecified |
| SCR04 | FEFO eligibility and atomic checkout enhancements | existing confirmed sale shape; implement expiry/eligibility server-side, agree discount/rounding (DEC01/DEC08), add idempotency/outcome reconciliation before automatic retries |
| SCR05 | Paged/filterable history `{search,from,to,paymentMethod,status,page,pageSize}` | `{items,total,page,pageSize}` and permitted detail; approve STAFF row scope; void/refund/restock DEC02/DEC09 before adding executable void |
| SCR06 | Product expiry/description fields and any category update | agree `{hasExpiry,description}` if in scope; do not silently discard entered values; no new enum/category policy |
| SCR07 | Receipt `{productId,quantity,unitCost,expiresOn,...approvedFields}` | committed batch + ledger; dates/required expiry enforced server-side; custom lot code/notes only if added to approved schema; no supplier integration inferred |
| SCR09 | Movement history `{productId,batchId,from,to,page,pageSize}` | `{items:[{id,batchId,delta,reason,actor,createdAt,beforeQty,afterQty}],total}`; before/after fields must be persisted/defined rather than fabricated |
| SCR10 | Customer-specific purchase-history query (OWNER only) | paged permitted sales for the customer; loyalty tiers, points, address and preferences have no current schema/approved policy |
| SCR11 remaining breakdowns | OWNER report dimensions by payment method, day, and category | Not provided by the current report API; UI labels these components as unavailable instead of showing invented values |
| SCR12 remaining decisions | Expense edit history, period locking, retention, payment source and receipt attachments | Not in the current model or API; fixed/variable and category-share chart breakdowns also lack an approved classification contract |
| SCR13 remaining | Profit breakdowns by category and waterfall | Current report provides exact period totals only; UI does not show breakdown without real aggregate data. DEC08 rounding remains unresolved; temporary amounts preserve three fractional digits without per-line rounding |
| SCR14 remaining | Store phone, tax code, address, terminal/bank details and backup status | No fields or source in the current RDS/API; expiryWarningDays is configuration only and does not add product HSD or FEFO behavior |
| SCR15 remaining | Credential provisioning, invitation and password reset | DEC06 remains pending. Current form only links a User that already exists using their full email; no credentials are created, sent or reset. |
| SCR16 governance | Article publishing and review workflow | DEC07 remains open. This implementation is read-only and does not publish/review articles, calculate or file taxes, or connect to government systems. |

Missing values display `—`, not fabricated zeroes; chart areas retain their axes/layout with an explicit unavailable state. Missing write operations are disabled and never emit success. SCR14 local form reset is UI-only. SCR12 form persistence now uses the expense API; period locking, edit history and retention are still open decisions. SCR15 lists and manages store-scoped STAFF memberships only; OWNER remains outside that list, and credential provisioning remains pending DEC06. SCR16 reads shared article records; neutral article fixtures are created only by tests, and the production database is not seeded with illustrative tax content.

## How teammates should integrate a screen

1. Open the screen's module listed in SCREEN_COVERAGE. Own that file and any private helper beside it; avoid editing `app.js` or duplicating the layout.
2. Agree the backend contract and authorization/data scope. Add an explicit adapter under `services/`; do not issue requests directly from inline DOM handlers.
3. Provide `load(signal)` to `resourceScreen`; its returned object becomes `state.data`. Keep `view(state)` a deterministic escaped template. Bind events in `bind(root,state,draw,refresh)` and reset pagination on search/filter changes.
4. Keep `context.signal` for reads and `context.isCurrent()` checks after asynchronous work. Never update DOM from a departed route. Shared state across navigation belongs only in `workspace.js` and must be cleared on identity change.
5. Enable save only when persistence exists. Use `submit` and confirm actual server response before showing success. Unsupported fields stay disabled with an explanation until they are saved end-to-end.
6. Use `openModal` for forms/detail overlays. It owns focus, close semantics and feedback. Do not install global inline click handlers or weaken CSP.
7. Test OWNER/STAFF and cross-store behavior through real APIs; role visibility is not authorization. Keep cost fields out of STAFF response contracts, not merely CSS.
8. Extend the existing test file for your route. Do not modify fixtures in application databases. Do not add resets, secrets, `.env`, `node_modules`, screenshot binaries or local DB files to commits.

To add a future route, put its module path and integration metadata in `registry.js` and role navigation in `routes.js`. SCR04–SCR10 provide the maintained UI for the existing retail APIs.

## Run and verify

```powershell
npm ci
npm run build
npm test
npm start
```

Configure the application connection and approved business types in `.env` locally; never paste credentials into chat or commit them. Registration remains unavailable if its approved type list is empty. Production connection/rollout and legacy ownership mapping remain separate from this frontend task.

The local application opens at `http://localhost:3000` with the default port. Apply `npm run db:deploy` only against an intended fresh database. For existing retail data, follow the schema and ownership review in [Account Access](ACCOUNT_ACCESS.md).

For browser/API verification, use a migrated, dedicated loopback MySQL database with a name ending `_test`:

```powershell
$env:TEST_DATABASE_URL = 'mysql://USER:PASSWORD@127.0.0.1:PORT/orbit_frontend_test'
npm run test:integration
npm run test:browser
npm run test:frontend
npm run audit:mockups
```

The URL above is a placeholder. `helpers.js` rejects non-loopback/non-test targets. Tests create unique test users/stores and use the real retail APIs; they never reset the database. Installed Chrome is required. Full coverage produces 17 desktop + 17 mobile screenshots, modal/error/empty screenshots, and `test-results/frontend/coverage.json`, all ignored. The captured widths are 1440px and 390px. See SCREEN_COVERAGE for visual results and known differences.
