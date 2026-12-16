import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openCampus, display } from '../helpers/browser.mjs';

test('Крупный текст сохраняет график, значения и выбор контраста', async (t) => {
  const page = await openCampus(t, 'home', 1440);
  await page.locator('.radar').waitFor();
  await display(page, 'large', 'dark');
  await page.reload();
  assert.equal(await page.locator('.radar').isVisible(), true);
  assert.equal(await page.locator('.skill-bars li:visible').count(), 6);
  assert.equal(await page.locator('.theme-toggle').isVisible(), false);
  await page.setViewportSize({ width: 320, height: 844 });
  assert.equal(await page.locator('.radar').isVisible(), true);
  assert.ok(
    await page
      .locator('.radar-view')
      .evaluate((el) => el.clientWidth >= el.scrollWidth),
  );
  await page.locator('.radar-view').screenshot({ path: '/tmp/finstate-radar.png' });
  await display(page, 'large', 'standard');
  await page.locator('.theme-toggle').waitFor();
});
test('Профиль и недельное расписание читаются при 150% на узком экране', async (t) => {
  const page = await openCampus(t, 'profile', 320);
  await display(page, 'large', 'light');
  await page.evaluate(() => document.fonts.ready);
  assert.ok(
    await page
      .locator('dt')
      .evaluateAll(
        (labels) =>
          labels.length > 0 &&
          labels.every(
            (dt) =>
              dt.getBoundingClientRect().bottom <=
              dt.nextElementSibling.getBoundingClientRect().top,
          ),
      ),
  );
  await page.goto(
    new URL('../../dist/index.html#schedule', import.meta.url).href,
  );
  await page.getByText('Неделя', { exact: true }).click();
  assert.equal(await page.locator('.week-day').count(), 7);
  assert.ok(
    await page
      .locator('.week-event strong')
      .evaluateAll(
        (names) =>
          names.length > 0 &&
          names.every(
            (el) => el.clientWidth >= 180 && el.scrollWidth <= el.clientWidth,
          ),
      ),
  );
});
test('Основные экраны помещаются в окно при стандартном и крупном тексте', async (t) => {
  const page = await openCampus(t);
  const errors = [];
  for (const size of ['normal', 'large']) {
    await display(page, size, 'standard');
    for (const width of [320, 390, 768, 1080]) {
      await page.setViewportSize({ width, height: 844 });
      for (const route of [
        'home',
        'learning',
        'schedule',
        'profile',
        'career',
        'campus',
        'dorm',
        'initiatives',
        'messenger',
        'assistant',
        'office',
        'shop',
        'support',
        'ethics',
      ]) {
        await page.goto(
          new URL('../../dist/index.html#' + route, import.meta.url).href,
        );
        await page.evaluate(() => document.fonts.ready);
        if (route === 'profile') await page.locator('.profile-head').waitFor();
        else
          await page
            .locator('.nav-item.active[data-go="' + route + '"]')
            .waitFor({ state: 'attached' });

        const brokenTabs = await page
          .locator('.tab')
          .evaluateAll((tabs) =>
            tabs.some(
              (tab) =>
                tab.scrollWidth > tab.clientWidth + 1 ||
                tab.clientHeight >
                  parseFloat(getComputedStyle(tab).fontSize) * 2 + 30,
            ),
          );
        if (brokenTabs) errors.push([size, width, route, 'перенос вкладки']);
        const overflow = await page.evaluate(() =>
          Math.max(
            document.documentElement.scrollWidth - innerWidth,
            ...Array.from(
              document.querySelectorAll(
                '.card,.lesson-card,.calendar-toolbar,.topbar',
              ),
              (el) => el.scrollWidth - el.clientWidth,
            ),
          ),
        );
        if (overflow > 1) errors.push([size, width, route, overflow]);
      }
    }
  }
  assert.deepEqual(errors, []);
});

test('Преподаватель может открыть дисциплину на телефоне и планшете', async (t) => {
  const page = await openCampus(t);
  await page.getByLabel('Меню профиля и выбор роли').click();
  await page
    .getByRole('button', { name: 'Преподаватель', exact: true })
    .click();
  await page.goto(
    new URL('../../dist/index.html#disciplines', import.meta.url).href,
  );
  for (const width of [360, 768]) {
    await page.setViewportSize({ width, height: 800 });
    await display(page, 'large', 'light');
    const buttons = page.getByRole('button', { name: 'Открыть дисциплину' });
    await buttons.first().waitFor();
    assert.ok(
      await buttons.evaluateAll((items) =>
        items.every((item) => {
          const rect = item.getBoundingClientRect(),
            card = item.closest('.card').getBoundingClientRect();
          return (
            rect.left >= card.left &&
            rect.right <= card.right &&
            rect.right <= innerWidth
          );
        }),
      ),
    );
  }
  await page.getByText('Открыть дисциплину', { exact: true }).first().click();
  await page.getByText('Содержание курса', { exact: true }).waitFor();
});
