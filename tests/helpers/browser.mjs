import { before, after } from 'node:test';
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
let browser;
before(async () => {
  const options = process.env.CHROME_PATH
    ? { executablePath: process.env.CHROME_PATH }
    : existsSync(chromium.executablePath())
      ? {}
      : { channel: 'chrome' };
  browser = await chromium.launch(options);
});
after(async () => await browser?.close());
export async function openCampus(t, route = 'home', width = 390) {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    locale: 'ru-RU',
  });
  t.after(() => page.close());
  page.setDefaultTimeout(3500);
  await page.goto(
    new URL('../../dist/index.html#' + route, import.meta.url).href,
  );
  await page.locator('#content').waitFor();
  return page;
}
export async function display(page, size, contrast) {
  await page.locator('[data-action=accessibility]').click();
  await page.locator('select[name=size]').selectOption(size);
  await page.locator('select[name=contrast]').selectOption(contrast);
  await page.getByRole('button', { name: 'Применить' }).press('Enter');
}
export async function save(page) {
  await page.locator('dialog [type=submit]').click();
  await page.locator('dialog').waitFor({ state: 'hidden' });
}
