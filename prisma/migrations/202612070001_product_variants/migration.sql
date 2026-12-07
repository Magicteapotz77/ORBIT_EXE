CREATE TABLE `ProductVariant` (
  `id` INTEGER NOT NULL AUTO_INCREMENT,
  `productId` INTEGER NOT NULL,
  `sku` VARCHAR(60) NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `size` VARCHAR(40) NULL,
  `color` VARCHAR(40) NULL,
  `sellPrice` INTEGER NOT NULL,
  `isActive` BOOLEAN NOT NULL DEFAULT true,
  INDEX `ProductVariant_productId_isActive_idx`(`productId`, `isActive`),
  UNIQUE INDEX `ProductVariant_productId_sku_key`(`productId`, `sku`),
  PRIMARY KEY (`id`),
  CONSTRAINT `ProductVariant_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `Product`(`id`) ON DELETE CASCADE ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `StockBatch` ADD COLUMN `variantId` INTEGER NULL;
CREATE INDEX `StockBatch_variantId_idx` ON `StockBatch`(`variantId`);
ALTER TABLE `StockBatch` ADD CONSTRAINT `StockBatch_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `ProductVariant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `SaleItem` ADD COLUMN `variantId` INTEGER NULL;
CREATE INDEX `SaleItem_variantId_idx` ON `SaleItem`(`variantId`);
ALTER TABLE `SaleItem` ADD CONSTRAINT `SaleItem_variantId_fkey` FOREIGN KEY (`variantId`) REFERENCES `ProductVariant`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
