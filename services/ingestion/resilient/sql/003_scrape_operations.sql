CREATE TABLE IF NOT EXISTS crawl_job_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  run_id BIGINT UNSIGNED NOT NULL,
  crawl_job_id BIGINT UNSIGNED NOT NULL,
  product_url_id BIGINT UNSIGNED NOT NULL,
  retailer VARCHAR(32) NOT NULL,
  url VARCHAR(1200) NOT NULL,
  attempt INT UNSIGNED NOT NULL,
  event_type ENUM('claimed','done','retry_scheduled','failed_final') NOT NULL,
  http_status INT NULL,
  duration_ms INT NULL,
  error_code VARCHAR(128) NULL,
  error_message TEXT NULL,
  happened_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_job_events_run_event (run_id, event_type),
  KEY idx_job_events_product (product_url_id),
  CONSTRAINT fk_job_events_run FOREIGN KEY (run_id) REFERENCES crawl_runs(id),
  CONSTRAINT fk_job_events_job FOREIGN KEY (crawl_job_id) REFERENCES crawl_jobs(id),
  CONSTRAINT fk_job_events_product FOREIGN KEY (product_url_id) REFERENCES product_urls(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS failed_payloads (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  run_id BIGINT UNSIGNED NOT NULL,
  crawl_job_id BIGINT UNSIGNED NOT NULL,
  retailer VARCHAR(32) NOT NULL,
  url VARCHAR(1200) NOT NULL,
  attempt INT UNSIGNED NOT NULL,
  final_url VARCHAR(1200) NULL,
  http_status INT NULL,
  payload_html MEDIUMTEXT NULL,
  created_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  KEY idx_failed_payloads_run (run_id),
  KEY idx_failed_payloads_retailer (retailer),
  CONSTRAINT fk_failed_payloads_run FOREIGN KEY (run_id) REFERENCES crawl_runs(id),
  CONSTRAINT fk_failed_payloads_job FOREIGN KEY (crawl_job_id) REFERENCES crawl_jobs(id)
) ENGINE=InnoDB;
