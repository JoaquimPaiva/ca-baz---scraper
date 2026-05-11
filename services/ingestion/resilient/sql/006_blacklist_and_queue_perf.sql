ALTER TABLE product_urls
  ADD COLUMN blacklist_until DATETIME NULL AFTER last_seen_at;

ALTER TABLE product_urls
  ADD COLUMN blacklist_reason VARCHAR(128) NULL AFTER blacklist_until;

ALTER TABLE product_urls
  ADD COLUMN blacklist_hits INT UNSIGNED NOT NULL DEFAULT 0 AFTER blacklist_reason;

ALTER TABLE product_urls
  ADD KEY idx_product_urls_blacklist (retailer, is_in_latest_sitemap, blacklist_until, status, last_scraped_at);

