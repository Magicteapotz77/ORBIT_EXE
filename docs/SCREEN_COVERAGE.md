# Screen coverage and visual verification

All **18 source directories** were inspected: the 17 SCR visual variants below plus the shared `executive_retail_console/DESIGN.md` reference. All 17 have actual visual pages; none terminates at a generic placeholder. SCR01–SCR03 retain full implemented account/session functionality. SCR04–SCR16 are complete visual skeletons, with available legacy API behavior connected and remaining requirements explicitly unavailable.

Source paths below are relative to `public/access/`. Auth wrappers use the shared `layouts/public-auth.js`; both dashboard variants share `screens/scr03-dashboard.js`. Protected pages all use `layouts/protected.js`. Canonical links are shown; SCR01/SCR02/SCR03 aliases are also supported.

| Screen ID | Mockup folder | Route | Source file | UI skeleton status | Functional status | API status | Authorized roles |
| --- | --- | --- | --- | --- | --- | --- | --- |
| SCR01 | `scr01_ng_k_t_i_kho_n_thi_t_l_p_c_a_h_ng` | `/#register` | `screens/scr01-register.js` | Complete; desktop/mobile verified | Full implemented registration, validation, confirmed redirect | Atomic auth/register; approved business types required | Guest |
| SCR02 | `scr02_ng_nh_p_h_th_ng` | `/#login` | `screens/scr02-login.js` | Complete; desktop/mobile verified | Full implemented login/session/logout | auth/login, auth/me, auth/logout | Guest; authenticated users redirect |
| SCR03 Owner | `scr03_t_ng_quan_owner` | `/#SCR03-owner` or `/#dashboard` | `screens/scr03-dashboard.js` | Complete; chart/alert slots retain unavailable states | Functional role dashboard/navigation; extra KPIs pending | dashboard + OWNER all-time finance/recent sales | OWNER |
| SCR03 Staff | `scr03_t_ng_quan_staff` | `/#SCR03-staff` or `/#dashboard` | `screens/scr03-dashboard.js` | Complete; search, cards, history/expiry areas | Functional dashboard and live product lookup; shift/expiry pending | restricted dashboard + products | STAFF |
| SCR04 | `scr04_b_n_h_ng_m_i_pos` | `/#SCR04` | `screens/scr04-pos.js` | Complete POS/catalog/cart/payment/receipt modal | Existing manual CASH/TRANSFER checkout functional; pending FEFO/holds/QR/loyalty | products/categories/customers + POST sales | OWNER, STAFF |
| SCR05 | `scr05_l_ch_s_b_n_h_ng_chi_ti_t_giao_d_ch` | `/#SCR05`; `/#SCR05/:id` | `screens/scr05-sales.js` | Complete summary/filter/list/detail/pagination layout | OWNER history/detail functional within 100-row API limit; STAFF unavailable; void gated | GET sales/detail OWNER; STAFF 403 until row-scope decision | OWNER, STAFF screen; OWNER data currently |
| SCR06 | `scr06_qu_n_l_s_n_ph_m_danh_m_c` | `/#SCR06` | `screens/scr06-products.js` | Complete table/filters/category modal/product drawer | Live list/search/filter/pagination, OWNER product create/update/status/category create | products/categories; expiry/description fields missing | OWNER CRUD, STAFF lookup |
| SCR07 | `scr07_nh_p_h_ng_theo_l` | `/#SCR07` | `screens/scr07-receive.js` | Complete entry/review/recent-receipts layout | Existing receipt transaction functional; lot code/expiry/notes unavailable | products/batches GET, batches POST | OWNER |
| SCR08 | `scr08_t_n_kho_h_n_s_d_ng` | `/#SCR08` | `screens/scr08-inventory.js` | Complete summary/filter/batch table/detail modal | Live quantity lookup and OWNER costs; expiry states unavailable | batches GET; expiry classification fields missing | OWNER, STAFF without costs |
| SCR09 | `scr09_i_u_ch_nh_t_n_kho` | `/#SCR09` | `screens/scr09-adjustment.js` | Complete form/preview/distribution/history layout | Existing justified adjustment functional; history API pending | products/batches GET, adjustments POST | OWNER |
| SCR10 | `scr10_qu_n_l_kh_ch_h_ng` | `/#SCR10` | `screens/scr10-customers.js` | Complete list/profile/modal/POS selection layout | Live lookup, OWNER name/phone create/update, POS selection; loyalty/history pending | customers GET/POST/PUT; customer history missing | OWNER CRUD, STAFF lookup/select |
| SCR11 | `scr11_b_o_c_o_doanh_thu` | `/#SCR11` | `screens/scr11-revenue.js` | Complete period/KPI/chart/breakdown/daily table layout | Visual skeleton; existing all-time revenue/count shown; period report unavailable | dashboard finance only; report API missing | OWNER |
| SCR12 | `scr12_chi_ph_ho_t_ng` | `/#SCR12` | `screens/scr12-expenses.js` | Complete summaries/list/expense form/chart layout | Visual skeleton; form/reset only; persistence/export disabled | expense APIs absent | OWNER |
| SCR13 | `scr13_l_i_nhu_n_c_t_nh` | `/#SCR13` | `screens/scr13-profit.js` | Complete equation/KPI/waterfall/OPEX/category-table layout | Visual skeleton; no fabricated COGS/expense/profit values | dashboard revenue only; profit report API absent | OWNER |
| SCR14 | `scr14_c_u_h_nh_c_a_h_ng` | `/#SCR14` | `screens/scr14-settings.js` | Complete store/operation/POS/system/save-bar layout | Visual skeleton; session identity shown; save disabled | identity/config available; settings read/update absent | OWNER |
| SCR15 | `scr15_qu_n_l_nh_n_vi_n` | `/#SCR15` | `screens/scr15-staff.js` | Complete list/filter/add/detail modals/RBAC matrix | Visual skeleton; current OWNER session row only; provisioning/edit disabled | membership API absent; DEC06 pending | OWNER |
| SCR16 | `scr16_tham_kh_o_th_ng_tin_thu` | `/#SCR16` | `screens/scr16-tax-reference.js` | Complete search/topic/article/sections/table/source layout | Visual skeleton; topic selection only; no legal/tax figures published | article list/detail/governance missing | OWNER |

## Mockup comparison and justified differences

`executive_retail_console` is a common design reference, not a route. Its navy rail, white header, light blue surfaces, rounded data cards, Manrope body font, Be Vietnam Pro headings and tabular figures are shared across implemented pages. Screen-specific split layouts, filters, form groups, data tables, charts and overlays follow their supplied reference compositions; responsive grids adapt them to mobile.

Live screenshots use an isolated test store with actual persisted API fixture records, not production data. Mockup sample transactions, customer balances, bank details, tax rates, shift times and chart numbers are not treated as real application state. For absent APIs, full chart/table/form geometry remains, accompanied by `—`, empty/unavailable text and disabled write actions. Product images use local neutral artwork because the existing product contract has no photo field. Extra registration fields/multi-branch/strength-policy/SLA claims from the mockup remain excluded under the account/RDS contract.

## Browser evidence

`npm run test:frontend` captures **34 page images**: `test-results/frontend/screens/<screen>-desktop.png` and `<screen>-mobile.png` for every row (dashboard names `SCR03-owner` and `SCR03-staff`). It also captures category/product/customer/member dialogs, a confirmed receipt, and error/empty states. These are requested local QA artifacts, intentionally ignored rather than committed. `test-results/frontend/coverage.json` records every variant, route, viewport and unexpected console/page error result.

Every variant was opened in installed headless Chrome at **1440×1000** and **390×844** using the actual Express application and isolated MySQL test database. All have a visible title, one main region, one protected shell where appropriate, internal table scrolling, no horizontal document overflow and no header overlap. Every desktop sidebar destination was clicked. All owner-only deep links were also attempted as STAFF and denied. All 34 captures were reviewed against the supplied references; unavailable states are structural comparisons rather than pixel equality with fictional populated records.

| Verification | Result |
| --- | --- |
| All 18 source directories inventoried and all 17 original screen PNGs inspected | PASS |
| All 17 variants: desktop and mobile route, title, layout and screenshot checks | PASS |
| Category/product/customer dialogs and actual saves | PASS |
| Actual receipt, stock adjustment and confirmed POS sale through frontend | PASS |
| Checkout network failure blocks automatic retry and survives reload | PASS |
| Pending checkout stays locked after dialog dismissal and navigation, and a malformed 200 response never shows a receipt | PASS |
| Loading, server error/retry, empty search and pagination | PASS |
| Missing API save actions cannot show success | PASS |
| STAFF allowed screens and denied OWNER routes; no cost/finance payload exposure | PASS |
| Unexpected JavaScript page errors / console errors | 0 / 0; expected injected 503, denied 401/403 and test network abort are classified separately |
| Backend auth/store isolation/retail regression suite | PASS on isolated MySQL |
| Application database rollout or production/browser acceptance | NOT TESTED; application credentials and deployment remain separate configuration dependencies |

## Remaining integration work

See [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) for existing request/response structures and proposed, explicitly unimplemented backend contracts. Outstanding areas include expiry/FEFO, report periods/aggregates, expenses, settings, staff provisioning/status APIs, article governance, staff history scope, loyalty fields, and void/refund policy. No backend guard was relaxed and no application database was seeded or migrated for this frontend delivery.

Registration awaits approved business-type values. Reports await decisions on discounts, rounding, voids/refunds and reporting periods. The configured application connection points to loopback MySQL on port 3306 and returned Prisma `P1000`. The isolated test connection on port 33317 passed. Review and assign legacy data ownership before making old rows visible to stores. See [Verification](VERIFICATION.md) and [Account Access](ACCOUNT_ACCESS.md).
