# Screen coverage and visual verification

Current source files are in `frontend/src/pages/`. The inventory below retains legacy filenames as a reference for the before screenshots. [React screen inventory](ARCHITECTURE_MIGRATION_REPORT.md#phạm-vi-màn-hình) · [Chrome comparison](../tests/reports/orbit-migration/evidence/visual-comparison.json)

The mockup audit covers the 17 SCR visual variants below and the shared `executive_retail_console/DESIGN.md` reference. SCR01–SCR03 implement account and session flows. SCR04–SCR16 retain their visual layouts and connect the existing APIs where available.

Source paths below are relative to `public/access/`. Auth wrappers use the shared `layouts/public-auth.js`; both dashboard variants share `screens/scr03-dashboard.js`. Protected pages all use `layouts/protected.js`. Canonical links are shown; SCR01/SCR02/SCR03 aliases are also supported.

| Screen ID | Mockup folder | Route | Source file | UI skeleton status | Functional status | API status | Authorized roles |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SCR01 | `scr01_ng_k_t_i_kho_n_thi_t_l_p_c_a_h_ng` | `/#register` | `screens/scr01-register.js` | Complete; desktop/mobile verified | Full implemented registration, validation, confirmed redirect | Atomic auth/register; approved business types required | Guest |
| SCR02 | `scr02_ng_nh_p_h_th_ng` | `/#login` | `screens/scr02-login.js` | Complete; desktop/mobile verified | Full implemented login/session/logout | auth/login, auth/me, auth/logout | Guest; authenticated users redirect |
| SCR03 Owner | `scr03_t_ng_quan_owner` | `/#SCR03-owner` or `/#dashboard` | `screens/scr03-dashboard.js` | Complete; chart/alert slots retain unavailable states | Functional role dashboard/navigation; extra KPIs pending | dashboard + OWNER all-time finance/recent sales | OWNER |
| SCR03 Staff | `scr03_t_ng_quan_staff` | `/#SCR03-staff` or `/#dashboard` | `screens/scr03-dashboard.js` | Complete; search, cards, history/expiry areas | Functional dashboard and live product lookup; shift/expiry pending | restricted dashboard + products | STAFF |
| SCR04 | `scr04_b_n_h_ng_m_i_pos` | `/#SCR04` | `screens/scr04-pos.js` | Complete POS/catalog/cart/payment/receipt modal | Manual CASH/TRANSFER checkout, optional customer, FIFO stock deduction and saved cost snapshots | products/categories/customers + POST sales | OWNER, STAFF |
| SCR05 | `scr05_l_ch_s_b_n_h_ng_chi_ti_t_giao_d_ch` | `/#SCR05`; `/#SCR05/:id` | `screens/scr05-sales.js` | Complete summary/filter/list/detail/pagination layout | OWNER history/detail functional within 100-row API limit; STAFF unavailable; void gated | GET sales/detail OWNER; STAFF 403 until row-scope decision | OWNER, STAFF screen; OWNER data currently |
| SCR06 | `scr06_qu_n_l_s_n_ph_m_danh_m_c` | `/#SCR06` | `screens/scr06-products.js` | Complete table/filters/category modal/product drawer | Live list/search/filter/pagination, OWNER product create/update/status, category create/rename and product-variant create/update | products/categories/variants; no product expiry fields | OWNER CRUD, STAFF lookup |
| SCR07 | `scr07_nh_p_h_ng_theo_l` | `/#SCR07` | `screens/scr07-receive.js` | Complete entry/review/recent-receipts layout | Existing receipt transaction functional; optional variant selection supported | products/batches GET, batches POST | OWNER |
| SCR08 | `scr08_t_n_kho_h_n_s_d_ng` | `/#SCR08` | `screens/scr08-inventory.js` | Complete summary/filter/batch table/detail modal | Live quantity lookup by product variant; OWNER sees costs, STAFF sees quantities only; no expiry classification | batches GET | OWNER, STAFF without costs |
| SCR09 | `scr09_i_u_ch_nh_t_n_kho` | `/#SCR09` | `screens/scr09-adjustment.js` | Complete form/preview/distribution/history layout | Justified adjustment with actor/reason, non-negative stock guard and recent movement ledger | products/batches/stock-movements GET, adjustments POST | OWNER |
| SCR10 | `scr10_qu_n_l_kh_ch_h_ng` | `/#SCR10` | `screens/scr10-customers.js` | Complete list/profile/modal/POS selection layout | Live lookup, OWNER name/phone create/update and purchase history; STAFF lookup/select only | customers GET/POST/PUT, owner customer sales GET | OWNER CRUD, STAFF lookup/select |
| SCR11 | `scr11_b_o_c_o_doanh_thu` | `/#SCR11` | `screens/scr11-revenue.js` | Complete period/KPI/chart/breakdown/daily table layout | Date range and period revenue/PAID count functional; chart, category/payment breakdowns, daily rows, VOID summary and export explicitly unavailable | OWNER GET `/api/reports/revenue?from=&to=`; store-scoped PAID aggregate | OWNER |
| SCR12 | `scr12_chi_ph_ho_t_ng` | `/#SCR12` | `screens/scr12-expenses.js` | Period summaries, paged list, create/edit form and chart placeholder | OWNER filters period, sees exact whole-period BIGINT total, creates/edits store-scoped expenses; chart, fixed/variable breakdown, export and audit history unavailable | OWNER GET/POST/PUT `/api/expenses`; period total independent of page | OWNER |
| SCR13 | `scr13_l_i_nhu_n_c_t_nh` | `/#SCR13` | `screens/scr13-profit.js` | Responsive period filters, profit equation and four KPIs | Functional period report with exact revenue, allocation-snapshot COGS, expense total and estimated profit; empty state, loading, retry and stale-request cancellation; no fabricated breakdown | OWNER GET `/api/reports/profit?from=&to=`; REPEATABLE READ snapshot | OWNER |
| SCR14 | `scr14_c_u_h_nh_c_a_h_ng` | `/#SCR14` | `screens/scr14-settings.js` | Store/operation/POS/system/save-bar layout | OWNER reads/updates store name, configured business type and nullable expiry warning days; restore uses latest saved values; header/dashboard/reload reflect saved name | OWNER GET/PUT `/api/store/settings`; store ownership and configured business types checked server-side | OWNER |
| SCR15 | `scr15_qu_n_l_nh_n_vi_n` | `/#SCR15` | `screens/scr15-staff.js` | Store-scoped STAFF list, email search/status filter, add existing-user modal and RBAC matrix | Lists only STAFF; OWNER cannot be toggled; active/inactive actions invalidate sessions on disable; credentials are not created or sent while DEC06 is pending | OWNER GET/POST/PATCH `/api/staff`; one active membership per User | OWNER |
| SCR16 | `scr16_tham_kh_o_th_ng_tin_thu` | `/#SCR16` | `screens/scr16-tax-reference.js` | Shared article list, search, detail, source/date metadata and empty/loading/retry states | OWNER reads global shared articles; content is escaped plain text with preserved newlines; only validated HTTP/HTTPS URLs are clickable; no illustrative production content | OWNER GET `/api/tax-articles` and GET `/api/tax-articles/:id`; DEC07 publishing/governance remains open | OWNER |

## Mockup comparison and justified differences

`executive_retail_console` is a common design reference, not a route. Its navy rail, white header, light blue surfaces, rounded data cards, Manrope body font, Be Vietnam Pro headings and tabular figures are shared across implemented pages. Screen-specific split layouts, filters, form groups, data tables, charts and overlays follow their supplied reference compositions; responsive grids adapt them to mobile.

Live screenshots use an isolated test store with actual persisted API fixture records, not production data. Mockup sample transactions, customer balances, bank details, tax rates, shift times and chart numbers are not treated as real application state. For absent APIs, full chart/table/form geometry remains, accompanied by `—`, empty/unavailable text and disabled write actions. Product images use local neutral artwork because the existing product contract has no photo field. Extra registration fields/multi-branch/strength-policy/SLA claims from the mockup remain excluded under the account/RDS contract.

## Browser evidence

`npm run test:frontend` captures **34 page images**: `test-results/frontend/screens/<screen>-desktop.png` and `<screen>-mobile.png` for every row (dashboard names `SCR03-owner` and `SCR03-staff`). It also captures category/product/customer/member dialogs, a confirmed receipt, and error/empty states. These are requested local QA artifacts, intentionally ignored rather than committed. `test-results/frontend/coverage.json` records every variant, route, viewport and unexpected console/page error result.

Every variant was reopened during recovery in installed headless Chrome at **1440×1000** and **390×844** against the actual Express application and isolated MySQL test database. The suite checks title, main region, protected shell where appropriate, table scrolling, document overflow, and header overlap. It clicks each desktop sidebar destination and checks that STAFF cannot open owner-only deep links. The 34 screenshots reviewed during the original delivery remain the visual comparison record. Recovery reran the browser assertions with screenshot capture suppressed.

| Verification | Result |
| --- | --- |
| All 18 source directories inventoried and all 17 original screen PNGs inspected | PASS |
| All 17 variants: desktop and mobile route, title, layout and screenshot checks | PASS |
| Category/product/customer dialogs and actual saves | PASS |
| Actual receipt, stock adjustment and confirmed POS sale through frontend | PASS |
| Checkout network failure blocks automatic retry and survives reload | PASS |
| Pending checkout stays locked after dialog dismissal and navigation, and a malformed 200 response never shows a receipt | PASS |
| Loading, server error/retry, empty search and pagination | PASS |
| Unsupported report breakdown/export controls remain explicitly unavailable | PASS in the historical browser run; these outputs still lack APIs |
| STAFF allowed screens and denied OWNER routes; no cost/finance payload exposure | PASS |
| Unexpected JavaScript page errors / console errors | 0 / 0; expected injected 503, denied 401/403 and test network abort are classified separately |
| Backend auth/store isolation/retail regression suite | PASS on isolated MySQL |
| Fresh local development schema and startup | PASS using a dedicated schema and connection on port 33317 |
| Original data rollout and production acceptance | NOT TESTED |

## Remaining integration work

See [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) for request/response structures and remaining decisions. Outstanding areas include staff credential provisioning (DEC06), tax article publishing/review governance (DEC07), decimal rounding policy (DEC08), STAFF sales-history row scope, and void/refund policy. Expense non-negativity and non-negative `expiryWarningDays` are temporary assumptions awaiting group approval. Product expiry/HSD is intentionally excluded from the Retail Operations implementation; checkout uses FIFO rather than FEFO.

## Acceptance rerun — 10 December 2026

| Check | Result | Evidence / limit |
| --- | --- | --- |
| `npm run build` | PASS | Prisma Client generation and frontend/server syntax validation completed. |
| `npm test` | PASS, 10/10 | Unit, route, and startup tests completed. |
| `npm run test:integration` | BLOCKED before test body | `TEST_DATABASE_URL` is not configured and `.env` is absent; the shared helper rejected execution before opening a database or running migration/test cases. |
| `npm run test:browser` | BLOCKED before browser launch | Same `_test` database guard. Chrome availability and visual interaction were not assessed in this rerun. |
| `npm run test:frontend` | BLOCKED before browser launch | Same `_test` database guard. No new screenshots or console/layout result were produced. |

The prior browser screenshots/results above are historical recovery evidence, not evidence from this acceptance rerun. [QA Fixture](QA_FIXTURE.md) documents the guarded, tagged fixture and PowerShell commands for rerunning the three database-backed suites and manual flows.

Production registration awaits approved business-type values. Reports await decisions on discounts, rounding, voids/refunds and reporting periods. The original local application connection on port 3306 returns Prisma `P1000`. Recovery uses a dedicated development schema on port 33317, separate from the test schema. Review and assign legacy data ownership before making old rows visible to stores. See [Verification](VERIFICATION.md) and [Account Access](ACCOUNT_ACCESS.md).
