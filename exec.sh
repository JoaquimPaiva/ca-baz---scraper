cd /home/kim/Workspace/cabaz.pt/services/ingestion/resilient

# 0) atualizar URLs/sitemaps
npm run import:sitemaps

# 1) Continente (10)
FRESH_RETAILER=continente FRESH_LIMIT=10 node src/queueFresh.js
RID=$(node -e "import('./src/db.js').then(async ({pool})=>{const [r]=await pool.query('SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 1'); console.log(r[0].id); await pool.end();})")
SCRAPE_RUN_ID=$RID node src/worker.js
SCRAPE_RUN_ID=$RID node src/report.js
SCRAPE_RUN_ID=$RID node src/qualityReport.js

# 2) Pingo Doce (10)
FRESH_RETAILER=pingodoce FRESH_LIMIT=10 node src/queueFresh.js
RID=$(node -e "import('./src/db.js').then(async ({pool})=>{const [r]=await pool.query('SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 1'); console.log(r[0].id); await pool.end();})")
SCRAPE_RUN_ID=$RID node src/worker.js
SCRAPE_RUN_ID=$RID node src/report.js
SCRAPE_RUN_ID=$RID node src/qualityReport.js

# 3) Auchan (10)
FRESH_RETAILER=auchan FRESH_LIMIT=10 node src/queueFresh.js
RID=$(node -e "import('./src/db.js').then(async ({pool})=>{const [r]=await pool.query('SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 1'); console.log(r[0].id); await pool.end();})")
SCRAPE_RUN_ID=$RID node src/worker.js
SCRAPE_RUN_ID=$RID node src/report.js
SCRAPE_RUN_ID=$RID node src/qualityReport.js

# 4) ALDI (10)
FRESH_RETAILER=aldi FRESH_LIMIT=10 node src/queueFresh.js
RID=$(node -e "import('./src/db.js').then(async ({pool})=>{const [r]=await pool.query('SELECT id FROM crawl_runs ORDER BY id DESC LIMIT 1'); console.log(r[0].id); await pool.end();})")
SCRAPE_RUN_ID=$RID node src/worker.js
SCRAPE_RUN_ID=$RID node src/report.js
SCRAPE_RUN_ID=$RID node src/qualityReport.js
