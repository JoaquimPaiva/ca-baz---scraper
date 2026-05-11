ALTER TABLE product_urls ADD COLUMN is_in_latest_sitemap TINYINT(1) NOT NULL DEFAULT 1 AFTER status;
ALTER TABLE product_urls ADD COLUMN first_seen_at DATETIME NULL AFTER last_scraped_at;
ALTER TABLE product_urls ADD COLUMN last_seen_at DATETIME NULL AFTER first_seen_at;

ALTER TABLE product_urls ADD KEY idx_product_urls_active_status (retailer, is_in_latest_sitemap, status);
