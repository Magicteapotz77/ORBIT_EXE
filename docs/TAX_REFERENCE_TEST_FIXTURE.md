# SCR16 test article fixture

This fixture creates three neutral records in `TaxArticle` to check SCR16. It includes multiline Vietnamese text with literal HTML characters, missing metadata, a safe HTTPS URL, and an unsafe `javascript:` URL. It contains no tax rules, rates, filing steps, or other illustrative guidance.

The article-only script and automated suites require `TEST_DATABASE_URL` to point to a dedicated loopback MySQL database whose name ends in `_test`. Use a separate schema such as `orbit_scr16_final_automation_test`. Both `orbit_manual_uat_test` and `orbit_migration_test` are reserved for interactive sessions. Apply the Prisma migrations to the automation database first, then run:

```powershell
node scripts/create-tax-article-test-fixture.js
```

To view the articles, run the app with `DATABASE_URL` pointed to the same local test database and sign in using an existing OWNER fixture, then open `/#SCR16`. Search for the printed `[TEST] Tài liệu tham khảo` titles. The app has no article-write endpoint and no sample article data is inserted in production.

For a ready two-store test setup that also exercises the finance and staff flows, use `scripts/create-qa-fixture.js` with `ORBIT_QA_FIXTURE_TARGET=test` and a local-only `ORBIT_QA_FIXTURE_PASSWORD`. It prints the generated OWNER emails and article title; the configured password is not printed. That script accepts only the dedicated `_test` database or a loopback `_dev`/`_development` database, as documented in its source.

The SCR16 integration, browser and edge suites create their own rows in the isolated test database and clean up the IDs they created at teardown. The browser suite uses the installed Chrome channel.

## Demo library

Run `node scripts/seed-tax-reference-demo.js` after setting `ORBIT_DEMO_DATABASE_URL` to an explicit local demo schema. This script recognizes the current local demo sandbox `orbit_migration_test` on the isolated MySQL instance, or a dedicated schema ending in `_demo`. It inserts six labeled illustrative articles. It reuses identical rows and stops on a conflicting title. The content has no review date pending DEC07. The URLs point to the [Cục Thuế support portal](https://hotronnt.gdt.gov.vn/) or its [electronic invoice portal](https://hoadondientu.gdt.gov.vn/).
