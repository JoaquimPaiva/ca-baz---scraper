export async function fetchHtmlWithPlaywright(url, timeoutMs = 45000) {
  let playwright;
  try {
    playwright = await import('playwright');
  } catch {
    const err = new Error('playwright_not_installed');
    err.code = 'PLAYWRIGHT_NOT_INSTALLED';
    throw err;
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent:
      'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    locale: 'pt-PT'
  });

  const page = await context.newPage();
  page.setDefaultTimeout(timeoutMs);

  try {
    await page.goto('https://www.continente.pt/', { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await page.waitForTimeout(900);

    const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await page.waitForTimeout(1200);

    const finalUrl = page.url();
    const html = await page.content();
    const httpStatus = resp?.status?.() ?? null;

    return { html, finalUrl, httpStatus };
  } finally {
    try {
      await context.close();
    } catch {
      // Ignore shutdown race when process is interrupted.
    }
    try {
      await browser.close();
    } catch {
      // Ignore shutdown race when process is interrupted.
    }
  }
}
