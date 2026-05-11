ALTER TABLE products ADD COLUMN source_product_id VARCHAR(255) NULL AFTER url;
ALTER TABLE products ADD COLUMN ean VARCHAR(32) NULL AFTER sku;
ALTER TABLE products ADD COLUMN ean_candidates JSON NULL AFTER ean;
ALTER TABLE products ADD COLUMN category VARCHAR(255) NULL AFTER brand;
ALTER TABLE products ADD COLUMN subcategory VARCHAR(255) NULL AFTER category;
ALTER TABLE products ADD COLUMN currency VARCHAR(12) NULL AFTER unit_price;

ALTER TABLE products ADD KEY idx_products_retailer_ean (retailer, ean);
