# Retail Operations implementation

This delivery implements the operational scope SCR04–SCR10 against the existing Express/Prisma/MySQL application and its current native HTML/CSS/JavaScript screens.

## Implemented workflows

- **SCR06 Product and Category Catalog:** store-scoped product and category lists; OWNER creates and edits products, toggles product active state, creates and renames categories, and creates/edits product variants. STAFF can only look up products and selling prices. Product SKU is unique within a store; category relations are checked against the same store.
- **SCR10 Customer Records:** OWNER creates/edits customer name and optional phone and views up to 50 recent purchases for a customer. STAFF can search/select existing customers only. A sale may have no customer.
- **SCR07 Receive Stock:** OWNER receives a positive quantity with non-negative integer unit cost. Each receipt creates a separate stock batch and a `RECEIPT` stock movement in one transaction. Product/variant ownership and active state are checked.
- **SCR08 Stock Review:** OWNER sees quantity and acquisition cost; STAFF receives quantity/product details only. Stock is displayed by batch and variant.
- **SCR09 Stock Adjustment:** OWNER adjusts one batch with a non-zero delta and required reason. The batch is locked in a transaction, negative resulting stock is rejected, and the adjustment movement is committed with the new balance. The screen reads the latest stock-movement ledger entries.
- **SCR04 POS:** OWNER/STAFF add products or variants, optionally select a customer, preview the cart and manually confirm CASH or TRANSFER. The server rechecks product status and stock, locks FIFO batches, snapshots sale price and unit cost, creates sale/items/allocations, deducts stock and records SALE movements in one transaction.
- **SCR05 Sales History:** OWNER reads the latest 100 sales and confirmed sale details. STAFF history is deliberately denied until the RDS row-scope decision is approved.

## Product expiry / HSD exclusion

The Retail Operations UI and APIs do not expose or use product expiry dates, expiry warnings, `hasExpiry`, expired/expiring states or FEFO allocation. Checkout uses FIFO (`receivedAt`, then batch id). Existing nullable `StoreSettings.expiryWarningDays` storage is retained as an unused legacy column for non-destructive compatibility; this release does not read or update it. The authentication session `expiresAt` is unrelated to product expiry and remains necessary for session security.

## Authorization and data integrity

Every retail query is scoped to the authenticated store. OWNER-only writes are enforced by the API, not only by hidden UI controls. STAFF cannot receive acquisition costs, read the stock-movement ledger, edit customers/products/categories, receive stock or adjust stock. Foreign-store product, category, customer, batch and sale references are rejected.

## Deliberately gated / not claimed as complete

- Sale void/refund/restock is not enabled because RDS DEC02 and DEC09 are pending.
- STAFF sales-history row scope is not enabled until approved.
- Supplier integration, custom supplier batch fields, barcode hardware integration, loyalty/points, voucher policy, automated bank verification and QR payments are not in this scope.
- Discount limits and rounding policy remain subject to DEC01/DEC08. The current persisted discount field is retained; confirm policy before production use.
- The current sales-history endpoint returns the latest 100 rows; full server-side date-range pagination is not part of this delivery.

## Database changes

No new table is required for these endpoint/UI additions. The product-variant migration already included in this source (`202612070001_product_variants`) remains required if it has not yet been deployed. Do not run `prisma migrate reset` against an existing store database.
