import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCampus, display } from '../helpers/browser.mjs';

test('Подписи компетенций видны и не пересекают диаграмму на телефоне, планшете и ПК', async (t) => {
  const page = await openCampus(t, 'home');
  const errors = [];
  for (const size of ['normal', 'medium', 'large']) {
    for (const contrast of ['standard', 'light', 'dark']) {
      await display(page, size, contrast);
      for (const width of [320, 360, 390, 480, 768, 1024, 1440, 1920, 2412]) {
        await page.setViewportSize({
          width,
          height: width === 2412 ? 1080 : 900,
        });
        for (const route of ['home', 'profile']) {
          await page.goto(
            new URL('../../dist/index.html#' + route, import.meta.url).href,
          );
          if (route === 'profile')
            await page.locator('.profile-head').waitFor();
          else
            await page
              .locator('.nav-item.active[data-go=home]')
              .waitFor({ state: 'attached' });
          await page.evaluate(() => document.fonts.ready);
          const result = await page.locator('.radar-layout').evaluate((el) => {
            const chart = el.querySelector('svg').getBoundingClientRect();
            const labels = [...el.querySelectorAll('.radar-name')];
            return {
              names: labels.map((x) => x.textContent),
              bad: labels
                .filter((x) => {
                  const r = x.getBoundingClientRect();
                  return (
                    x.scrollWidth > x.clientWidth + 1 ||
                    r.width <= 0 ||
                    r.height <= 0 ||
                    (Math.min(r.right, chart.right) -
                      Math.max(r.left, chart.left) >
                      1 &&
                      Math.min(r.bottom, chart.bottom) -
                        Math.max(r.top, chart.top) >
                        1)
                  );
                })
                .map((x) => x.textContent),
              width: el.clientWidth,
              scroll: el.scrollWidth,
            };
          });
          assert.deepEqual(result.names, [
            'Python',
            'Финансы',
            'Визуализация',
            'SQL',
            'Математика',
            'Machine Learning',
          ]);
          if (result.bad.length || result.scroll > result.width + 1)
            errors.push({ size, contrast, width, route, result });
          if (
            route === 'home' &&
            contrast === 'standard' &&
            ((width === 320 && size === 'normal') ||
              (width === 390 && size === 'large') ||
              (width === 1440 && size === 'normal'))
          )
            await page
              .locator('.radar-view')
              .screenshot({ path: `/tmp/radar-${width}-${size}.png` });
        }
      }
    }
  }
  assert.deepEqual(errors, []);
});
