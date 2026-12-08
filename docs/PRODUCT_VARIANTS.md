# Product variants

Products may have zero or more `ProductVariant` records. Each variant has its own SKU, display name, optional size/color, sell price and active status. Inventory is stored in `StockBatch.variantId`, and checkout snapshots the selected variant and price in `SaleItem.variantId` / `sellPriceSnapshot`.

## Migration

Apply the additive migration `202612070001_product_variants` with `npm run db:deploy`. Existing product records and stock batches are retained. Existing batches remain attached to the base product (`variantId = NULL`); when a product gains variants, those legacy quantities appear in POS as **Tồn chưa phân loại** until they are sold or otherwise reconciled. New receipts for a product with active variants must select a variant.

## Product API

- `GET /api/products` returns `variants`, each with its own `stock`, and `baseStock` for legacy product-level batches.
- `POST /api/products` accepts optional `variants: [{ sku, name, size, color, sellPrice }]`.
- `POST /api/products/:id/variants` creates a variant.
- `PUT /api/products/:id/variants/:variantId` updates SKU, name, size, color, price and active status.
- `POST /api/batches` accepts `variantId` for variant-specific receipts.
- `POST /api/sales` accepts `variantId` on each item; FIFO batch allocation is scoped to the selected variant. Legacy product-level batches remain sellable as unclassified stock.

All product/variant operations are scoped to the authenticated store through the parent product. The migration is additive and does not redistribute historical inventory automatically.


## Product attributes

- Products can store up to 30 optional custom attributes as JSON key/value pairs, for example `Thương hiệu: Nike`, `Chất liệu: Cotton`, or `Xuất xứ: Việt Nam`.
- The owner can add or remove custom attributes while creating or editing a product. Both the attribute name and its base value are required when an attribute row is used.
- When creating or editing a variant, the form requires a value for every attribute defined on the parent product. Variant values are stored separately so each variant can override the parent's base value.
- Apply the additive migration `202612080001_product_attributes` with `npm run db:deploy`; existing products and variants remain valid with `attributes = NULL` until edited.
